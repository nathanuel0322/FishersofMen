import { supabase } from "../supabase";
import { Buffer } from "buffer";
import Rusha from 'rusha';

export const hideNavBar = (navigation) => navigation.setOptions({ tabBarStyle: { display: "none" } });

export const uploadFileToBackblaze = async (imgres, location, replace) => {
    try {
        console.log("replace:", replace)
        // Convert the image data from Base64 to binary
        const binaryImage = Buffer.from(imgres, "base64");
        
        // Get the SHA-1 digest of the binary image data
        const digest = Rusha.createHash().update(binaryImage).digest('hex');

        const { data: { user } } = await supabase.auth.getUser();
        console.log("user metadata:", user.user_metadata);
        const { data: userdata, error: usererror } = await supabase.from("users").select("*").eq("email", user.user_metadata.email).single();
        if (usererror) {
            console.error("Error getting user:", usererror);
            throw new Error("Error getting user");
        }
        // console.log("userdata:", userdata);

        const detailsResponse = await fetch(`https://fishers-of-men.onrender.com/uploaddetails`);
        if (!detailsResponse.ok) {
            console.error('Failed to get upload details:', detailsResponse.status);
            throw new Error('Failed to get upload details');
        }
        
        const fileName = location + "/" + (location === "headers" ? "header" + userdata.id + ".jpeg" : "profile" + userdata.id + ".jpeg");
        console.log("fileName:", fileName);
        const details = await detailsResponse.json();

        if (replace) {
            // get fileid
            const listData = await fetch(`https://fishers-of-men.onrender.com/listfilenames?fileName=${fileName}`)
            if (!listData.ok) {
                console.error('Failed to get file id:', listData.status);
                throw new Error('Failed to get file id');
            }
            console.log("listData:", listData);
    
            let listDataJson = await listData.json();
            console.log("listDataJson:", listDataJson);
    
            // delete file
            console.log("fileName:", fileName, "fileId:", listDataJson.files[0].fileId);
            const deleteResponse = await fetch(`https://fishers-of-men.onrender.com/deletefile`, {
                method: "POST",
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fileName: fileName,
                    fileId: listDataJson.files[0].fileId
                })
            })
            if (!deleteResponse.ok) {
                console.error('Failed to delete file:', deleteResponse.status);
                throw new Error('Failed to delete file');
            }
        }

        const uploadResponse = await fetch(details.uploadUrl, {
            method: 'POST',
            headers: {
                'Authorization': details.uploadAuthorizationToken,
                'X-Bz-File-Name': fileName,
                'Content-Type':"image/jpeg",
                'Content-Length': binaryImage.length.toString(),
                'X-Bz-Content-Sha1': digest
            },
            body: binaryImage
        });
    
        if (uploadResponse.ok) {
            const data = await uploadResponse.json();
            console.log("data from response:", data);
            const filelink = `https://f004.backblazeb2.com/file/fishersofmen/${data.fileName}`
            
            // Add cache-busting query parameter
            const cacheBustedFilelink = `${filelink}?v=${Date.now()}`;

            if (location === "headers") {
                try {
                    const { data, error } = await supabase.from("users")
                        .update({ coverurl: cacheBustedFilelink })
                        .eq("email", user.user_metadata.email)
                        .select();
                    if (error) {
                        console.error("Error inserting file into database:", error);
                        throw new Error("Error inserting file into database");
                    }
                    return cacheBustedFilelink;
                } catch (error) {
                    console.error("Error updating user:", error);
                    throw new Error("Error updating user");
                }
            }
        } else {
            console.error('File upload failed:', uploadResponse.status);
            const body = await uploadResponse.json();
            console.log("uploadResponse:", body);
            // Handle the error here
            throw new Error('File upload failed');
        }
    } catch (error) {
        console.error('Error during file upload:', error);
        // Return false on error
        return false;
    }
}