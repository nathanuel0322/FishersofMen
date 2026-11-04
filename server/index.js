// Upload server for profile and header photos, which are stored in Backblaze B2.
// The app (client/components/GlobalFunctions.ts) calls these endpoints to get an upload URL and token,
// and to find and delete the previous photo before uploading a replacement.
import express from "express";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Headers", "*");
    if (req.method === "OPTIONS") {
        res.header("Access-Control-Allow-Methods", "PUT, POST, PATCH, DELETE, GET");
        return res.status(200).json({});
    }
    next();
});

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
        `${apiUrl}/b2api/v2/b2_list_file_versions?bucketId=${process.env.BACKBLAZE_BUCKETID}&startFileName=${fileName}&maxFileCount=1`,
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

app.get("/uploaddetails", (req, res) => {
    res.status(200).json({ uploadUrl, uploadAuthorizationToken, apiUrl });
});

app.get("/listfilenames", async (req, res) => {
    const fileName = req.query.fileName;
    try {
        let data = await listFileNames(fileName);
        if (data.code === "bad_auth_token") {
            await refreshAuthorization();
            data = await listFileNames(fileName);
        }
        res.status(200).json(data);
    } catch (error) {
        console.error("Error listing file names:", error.message);
        res.status(500).json({ error: error.message });
    }
});

app.post("/deletefile", async (req, res) => {
    const { fileName, fileId } = req.body;
    try {
        const data = await deleteFileVersion(fileName, fileId);
        res.status(200).json(data);
    } catch (error) {
        console.error("Error deleting file:", error.message);
        res.status(500).json({ error: error.message });
    }
});

init();

const port = process.env.PORT || 3001;
app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});

export default app;
