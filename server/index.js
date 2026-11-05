// Upload server for profile and header photos, which are stored in Backblaze B2.
//
// The app (client/components/GlobalFunctions.ts) sends the photo to POST /upload with the user's Supabase
// access token. The server checks the token, checks the file is an image, uploads it to B2 under that
// user's own file name, and then deletes the older versions of that file. The app never sees a B2 token.
//
// /uploaddetails, /listfilenames and /deletefile are the endpoints app builds from before /upload call.
// They hand out a bucket-wide upload token and can't be tied to a user, so turn them off with
// DISABLE_LEGACY_ENDPOINTS=true once those builds are no longer in use.
import crypto from "node:crypto";
import express from "express";
import dotenv from "dotenv";

dotenv.config();

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const LOCATIONS = { profilepic: "profile", headers: "header" };
const LEGACY_ENDPOINTS = process.env.DISABLE_LEGACY_ENDPOINTS !== "true";

const app = express();

app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    // "*" doesn't cover Authorization in browsers, so name the headers the app sends
    res.header("Access-Control-Allow-Headers", "Authorization, Content-Type");
    if (req.method === "OPTIONS") {
        res.header("Access-Control-Allow-Methods", "GET, POST");
        return res.status(200).json({});
    }
    next();
});

// ---- B2 ----

let authorizationToken = "";
let apiUrl = "";
let uploadUrl = "";
let uploadAuthorizationToken = "";

// B2 authorization normally comes from the latest run of a cron-job.org job (4833053) that calls
// b2_authorize_account on a schedule; its response body is the authorization JSON.
async function authorizeFromCronJob() {
    const headers = {
        Authorization: `Bearer ${process.env.CRON_JOB_KEY}`,
        "Content-Type": "application/json",
    };
    const historyResponse = await fetch("https://api.cron-job.org/jobs/4833053/history", { headers });
    const history = await historyResponse.json();
    const detailsResponse = await fetch(
        `https://api.cron-job.org/jobs/4833053/history/${history.history[0].identifier}`,
        { headers }
    );
    const details = await detailsResponse.json();
    return JSON.parse(details.jobHistoryDetails.body);
}

// Authorizes with B2 directly, using AUTH_HEADER_VALUE ("Basic <base64 of keyId:applicationKey>").
async function authorizeDirectly() {
    const response = await fetch("https://api.backblazeb2.com/b2api/v2/b2_authorize_account", {
        headers: { Authorization: process.env.AUTH_HEADER_VALUE },
    });
    if (!response.ok) throw new Error(`b2_authorize_account failed: ${response.status}`);
    return response.json();
}

async function refreshUploadUrl() {
    const response = await fetch(
        `${apiUrl}/b2api/v2/b2_get_upload_url?bucketId=${process.env.BACKBLAZE_BUCKETID}`,
        { headers: { Authorization: authorizationToken } }
    );
    if (!response.ok) throw new Error(`b2_get_upload_url failed: ${response.status}`);
    const data = await response.json();
    uploadUrl = data.uploadUrl;
    uploadAuthorizationToken = data.authorizationToken;
}

async function authorize(fromCronJob) {
    const account = fromCronJob ? await authorizeFromCronJob() : await authorizeDirectly();
    authorizationToken = account.authorizationToken;
    apiUrl = account.apiUrl;
    await refreshUploadUrl();
}

let authorizing = null;

// Shares one authorization attempt between concurrent requests.
function reauthorize() {
    authorizing ??= authorize(false).finally(() => {
        authorizing = null;
    });
    return authorizing;
}

const ready = authorize(true).catch(async (error) => {
    console.error("Couldn't authorize from cron-job.org, trying B2 directly:", error.message);
    try {
        await authorize(false);
    } catch (directError) {
        console.error("Couldn't authorize with B2:", directError.message);
    }
});

// Calls a B2 API endpoint, re-authorizing once if the account token was rejected.
async function b2Api(path, { method = "GET", body } = {}) {
    await ready;
    for (let attempt = 0; ; attempt++) {
        if (!apiUrl) await reauthorize();
        const response = await fetch(`${apiUrl}/b2api/v2/${path}`, {
            method,
            headers: { Authorization: authorizationToken },
            body: body && JSON.stringify(body),
        });
        if (response.status === 401 && attempt === 0) {
            await reauthorize();
            continue;
        }
        const data = await response.json();
        if (!response.ok) {
            const error = new Error(`${path} failed: ${response.status} ${data.code ?? ""}`);
            error.b2 = data;
            throw error;
        }
        return data;
    }
}

async function listFileVersions(fileName, maxFileCount = 1) {
    const data = await b2Api(
        `b2_list_file_versions?bucketId=${process.env.BACKBLAZE_BUCKETID}&startFileName=${encodeURIComponent(fileName)}&maxFileCount=${maxFileCount}`
    );
    // B2 lists from startFileName onward, so results can include other files. Only keep exact matches.
    return { ...data, files: (data.files ?? []).filter((file) => file.fileName === fileName) };
}

function deleteFileVersion(fileName, fileId) {
    return b2Api("b2_delete_file_version", { method: "POST", body: { fileName, fileId } });
}

// Uploads to B2. An upload URL can expire or get busy, so on 401/408/429/5xx this gets a fresh one and
// tries again (B2's documented way to handle those).
async function uploadFile(fileName, contentType, bytes) {
    await ready;
    const sha1 = crypto.createHash("sha1").update(bytes).digest("hex");

    for (let attempt = 0; ; attempt++) {
        if (!uploadUrl) await reauthorize();
        let response;
        try {
            response = await fetch(uploadUrl, {
                method: "POST",
                headers: {
                    Authorization: uploadAuthorizationToken,
                    "X-Bz-File-Name": encodeURIComponent(fileName),
                    "Content-Type": contentType,
                    "Content-Length": String(bytes.length),
                    "X-Bz-Content-Sha1": sha1,
                },
                body: bytes,
            });
        } catch (error) {
            if (attempt >= 2) throw error;
            await refreshUploadUrl().catch(() => reauthorize());
            continue;
        }

        if (response.ok) return response.json();

        const retryable = [401, 408, 429].includes(response.status) || response.status >= 500;
        if (!retryable || attempt >= 2) {
            throw new Error(`Upload failed: ${response.status} ${await response.text()}`);
        }
        await refreshUploadUrl().catch(() => reauthorize());
    }
}

// ---- Users ----

// Checks the Supabase access token with Supabase Auth and sets req.userId.
async function requireUser(req, res, next) {
    const header = req.get("Authorization") || "";
    const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
    if (!token) return res.status(401).json({ error: "Not signed in" });

    try {
        const response = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, {
            headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
        });
        if (response.status === 401 || response.status === 403) {
            return res.status(401).json({ error: "Invalid or expired session" });
        }
        if (!response.ok) {
            console.error("Supabase auth check failed:", response.status);
            return res.status(502).json({ error: "Could not verify session" });
        }
        const user = await response.json();
        if (!user?.id) return res.status(401).json({ error: "Invalid or expired session" });
        req.userId = user.id;
        next();
    } catch (error) {
        console.error("Error verifying session:", error.message);
        res.status(502).json({ error: "Could not verify session" });
    }
}

// Works out the image type from the file's first bytes rather than trusting the Content-Type header.
function imageType(bytes) {
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
    if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
        return "image/png";
    }
    if (
        bytes.length >= 12 &&
        bytes.subarray(0, 4).toString("latin1") === "RIFF" &&
        bytes.subarray(8, 12).toString("latin1") === "WEBP"
    ) {
        return "image/webp";
    }
    return null;
}

// ---- Routes ----

// Body: the raw image bytes. Query: location=profilepic|headers.
// Responds with { fileName } (the B2 file name; the public URL is the bucket's download URL + fileName).
app.post(
    "/upload",
    requireUser,
    express.raw({ type: () => true, limit: MAX_UPLOAD_BYTES }),
    async (req, res) => {
        const prefix = LOCATIONS[req.query.location];
        if (!prefix) return res.status(400).json({ error: "location must be profilepic or headers" });

        const bytes = req.body;
        if (!Buffer.isBuffer(bytes) || bytes.length === 0) return res.status(400).json({ error: "No image" });
        const contentType = imageType(bytes);
        if (!contentType) return res.status(415).json({ error: "Only JPEG, PNG and WebP images are allowed" });

        // The name is fixed per user, so users can only ever write their own two photos
        const fileName = `${req.query.location}/${prefix}${req.userId}.jpeg`;

        try {
            const uploaded = await uploadFile(fileName, contentType, bytes);

            // Delete the versions this one replaces. A failure here doesn't fail the upload.
            try {
                const { files } = await listFileVersions(fileName, 20);
                for (const file of files) {
                    if (file.fileId !== uploaded.fileId) await deleteFileVersion(file.fileName, file.fileId);
                }
            } catch (error) {
                console.error(`Couldn't delete old versions of ${fileName}:`, error.message);
            }

            res.status(200).json({ fileName: uploaded.fileName });
        } catch (error) {
            console.error("Error uploading file:", error.message);
            res.status(500).json({ error: "Upload failed" });
        }
    }
);

// Too large for express.raw
app.use((error, req, res, next) => {
    if (error.type === "entity.too.large") {
        return res.status(413).json({ error: `Images must be under ${MAX_UPLOAD_BYTES / 1024 / 1024} MB` });
    }
    next(error);
});

// ---- Legacy endpoints (app builds from before /upload) ----

function legacyOnly(req, res, next) {
    if (!LEGACY_ENDPOINTS) return res.status(410).json({ error: "Update the app to upload photos" });
    next();
}

app.get("/uploaddetails", legacyOnly, async (req, res) => {
    await ready;
    res.status(200).json({ uploadUrl, uploadAuthorizationToken, apiUrl });
});

app.get("/listfilenames", legacyOnly, async (req, res) => {
    try {
        res.status(200).json(await listFileVersions(String(req.query.fileName ?? "")));
    } catch (error) {
        console.error("Error listing file names:", error.message);
        res.status(500).json({ error: error.message });
    }
});

app.post("/deletefile", legacyOnly, express.json(), async (req, res) => {
    const { fileName, fileId } = req.body ?? {};
    try {
        res.status(200).json(await deleteFileVersion(fileName, fileId));
    } catch (error) {
        console.error("Error deleting file:", error.message);
        res.status(500).json({ error: error.message });
    }
});

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
    console.error("SUPABASE_URL and SUPABASE_ANON_KEY must be set to verify sessions");
}

const port = process.env.PORT || 3001;
app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});

export default app;
