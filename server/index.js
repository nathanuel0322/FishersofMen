// Upload server for profile and header photos, which are stored in Backblaze B2.
// The app (client/components/GlobalFunctions.ts) calls these endpoints to get an upload URL and token,
// and to find and delete the previous photo before uploading a replacement.
//
// Requests carry the user's Supabase access token ("Authorization: Bearer <token>"). A user can only list
// and delete their own photos. Until REQUIRE_AUTH is "true", requests without a token are still served
// (without the ownership checks) so app builds from before tokens were sent keep working.
import express from "express";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    // "*" doesn't cover Authorization in browsers, so name the headers the app sends
    res.header("Access-Control-Allow-Headers", "Authorization, Content-Type");
    if (req.method === "OPTIONS") {
        res.header("Access-Control-Allow-Methods", "PUT, POST, PATCH, DELETE, GET");
        return res.status(200).json({});
    }
    next();
});

const REQUIRE_AUTH = process.env.REQUIRE_AUTH === "true";

// Checks the Supabase access token with Supabase Auth and sets req.userId. A request with a bad token is
// always refused; one with no token is refused only when REQUIRE_AUTH is on.
async function authenticate(req, res, next) {
    const header = req.get("Authorization") || "";
    const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";

    if (!token) {
        if (REQUIRE_AUTH) return res.status(401).json({ error: "Not signed in" });
        console.warn(`Unauthenticated request to ${req.path} (allowed while REQUIRE_AUTH is off)`);
        req.userId = null;
        return next();
    }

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

// The only files a user may list or delete: their profile photo and their header photo.
function ownFileNames(userId) {
    return [`profilepic/profile${userId}.jpeg`, `headers/header${userId}.jpeg`];
}

function mayAccess(req, fileName) {
    if (typeof fileName !== "string" || !fileName) return false;
    if (req.userId === null) return true; // no token, allowed only while REQUIRE_AUTH is off
    return ownFileNames(req.userId).includes(fileName);
}

let authorizationToken = "";
let apiUrl = "";
let uploadUrl = "";
let uploadAuthorizationToken = "";

async function getUploadUrl() {
    const response = await fetch(
        `${apiUrl}/b2api/v2/b2_get_upload_url?bucketId=${process.env.BACKBLAZE_BUCKETID}`,
        {
            method: "GET",
            headers: { Authorization: authorizationToken },
        }
    );

    return response.json();
}

// B2 account authorization comes from the latest run of a cron-job.org job (4833053) that calls
// b2_authorize_account on a schedule; its response body is the authorization JSON.
async function authorizeAccount() {
    const headers = {
        Authorization: `Bearer ${process.env.CRON_JOB_KEY}`,
        "Content-Type": "application/json",
    };
    const historyResponse = await fetch("https://api.cron-job.org/jobs/4833053/history", {
        method: "GET",
        headers,
    });
    const history = await historyResponse.json();
    const detailsResponse = await fetch(
        `https://api.cron-job.org/jobs/4833053/history/${history.history[0].identifier}`,
        { method: "GET", headers }
    );
    const details = await detailsResponse.json();
    return JSON.parse(details.jobHistoryDetails.body);
}

async function init() {
    try {
        const accountData = await authorizeAccount();
        authorizationToken = accountData.authorizationToken;
        apiUrl = accountData.apiUrl;

        const uploadData = await getUploadUrl();
        uploadUrl = uploadData.uploadUrl;
        uploadAuthorizationToken = uploadData.authorizationToken;
    } catch (error) {
        console.error("Error getting upload url:", error.message);
    }
}

async function listFileNames(fileName) {
    const response = await fetch(
        `${apiUrl}/b2api/v2/b2_list_file_versions?bucketId=${process.env.BACKBLAZE_BUCKETID}&startFileName=${encodeURIComponent(fileName)}&maxFileCount=1`,
        {
            method: "GET",
            headers: { Authorization: authorizationToken },
        }
    );
    return response.json();
}

async function refreshAuthorization() {
    const authData = await fetch(`${apiUrl}/b2api/v2/b2_authorize_account`, {
        method: "GET",
        headers: { Authorization: process.env.AUTH_HEADER_VALUE },
    });

    if (!authData.ok) {
        console.error("Failed to authorize account:", authData.status);
        throw new Error("Failed to authorize account");
    }

    const authDataJson = await authData.json();
    apiUrl = authDataJson.apiUrl;
    authorizationToken = authDataJson.authorizationToken;

    const uploadData = await getUploadUrl();
    uploadUrl = uploadData.uploadUrl;
    uploadAuthorizationToken = uploadData.authorizationToken;
}

async function deleteFileVersion(fileName, fileId) {
    const deleteResponse = await fetch(`${apiUrl}/b2api/v2/b2_delete_file_version`, {
        method: "POST",
        headers: { Authorization: authorizationToken },
        body: JSON.stringify({ fileName, fileId }),
    });

    if (!deleteResponse.ok) {
        console.error("Failed to delete file:", deleteResponse.status);
        throw new Error("Failed to delete file");
    }

    return deleteResponse.json();
}

app.get("/uploaddetails", authenticate, (req, res) => {
    res.status(200).json({ uploadUrl, uploadAuthorizationToken, apiUrl });
});

app.get("/listfilenames", authenticate, async (req, res) => {
    const fileName = req.query.fileName;
    if (!mayAccess(req, fileName)) return res.status(403).json({ error: "Not your file" });
    try {
        let data = await listFileNames(fileName);
        if (data.code === "bad_auth_token") {
            await refreshAuthorization();
            data = await listFileNames(fileName);
        }
        // B2 lists from startFileName onward, so the first result can be someone else's file when this one
        // doesn't exist. Only return an exact match.
        if (Array.isArray(data.files)) {
            data = { ...data, files: data.files.filter((file) => file.fileName === fileName) };
        }
        res.status(200).json(data);
    } catch (error) {
        console.error("Error listing file names:", error.message);
        res.status(500).json({ error: error.message });
    }
});

app.post("/deletefile", authenticate, async (req, res) => {
    const { fileName, fileId } = req.body;
    // B2 only deletes when fileId belongs to fileName, so checking the name is enough
    if (!mayAccess(req, fileName)) return res.status(403).json({ error: "Not your file" });
    try {
        const data = await deleteFileVersion(fileName, fileId);
        res.status(200).json(data);
    } catch (error) {
        console.error("Error deleting file:", error.message);
        res.status(500).json({ error: error.message });
    }
});

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
    console.error("SUPABASE_URL and SUPABASE_ANON_KEY must be set to verify sessions");
}

init();

const port = process.env.PORT || 3001;
app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});

export default app;
