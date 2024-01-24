import { supabase } from "../supabase";
import * as Crypto from 'expo-crypto';

const baseUrl = process.env.NODE_ENV === 'development' ? 'http://localhost:3001' : 'https://fishersofmen.onrender.com'

export const hideNavBar = (navigation) => navigation.setOptions({ tabBarStyle: { display: "none" } });

export const uploadFileToBackblaze = async (uri, location, replace) => {
    try {
        // console.log("uri:", uri);
        // convert uri to blob
        const response = await fetch(uri);
        const blob = await response.blob();

        // console.log("blob:", blob);

        const { data: { user } } = await supabase.auth.getUser();
        // console.log("data for current user:", data);
        const { data: userdata, error: usererror } = await supabase.from("users").select("*").eq("email", user.user_metadata.email)
        if (usererror) {
            console.error("Error getting user:", usererror);
            throw new Error("Error getting user");
        }
        // console.log("userdata for current user:", userdata);
        const sha1Checksum = await calculateSHA1(blob);
        console.log("sha1Checksum:", sha1Checksum);

        // console.log("makling call to get upload details:", `${baseUrl}/uploaddetails`);
        const detailsResponse = await fetch(`${baseUrl}/uploaddetails`);
        console.log("detailsResponse:", detailsResponse);
        if (!detailsResponse.ok) {
            console.error('Failed to get upload details:', detailsResponse.status);
            throw new Error('Failed to get upload details');
        }
        
        const fileName = location + "/" + (location === "profilecover" ? "cover" + userdata.id + ".jpeg" : file.name);
        const details = await detailsResponse.json();

        if (replace) {
            // get fileid
            const listData = await fetch(`${baseUrl}/listfilenames?fileName=${fileName}`)
            if (!listData.ok) {
                console.error('Failed to get file id:', listData.status);
                throw new Error('Failed to get file id');
            }
            console.log("listData:", listData);
    
            let listDataJson = await listData.json();
            console.log("listDataJson:", listDataJson);
    
            // delete file
            console.log("fileName:", fileName, "fileId:", listDataJson.files[0].fileId);
            const deleteResponse = await fetch(`${baseUrl}/deletefile`, {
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

        console.log("details:", details);

        const uploadResponse = await fetch(details.uploadUrl, {
            method: 'POST',
            headers: {
                'Authorization': details.uploadAuthorizationToken,
                'X-Bz-File-Name': fileName,
                'Content-Type': file.type,
                'Content-Length': file.size.toString(),
                'X-Bz-Content-Sha1': sha1Checksum
            },
            body: file,
        });
    
        if (uploadResponse.ok) {
            const data = await uploadResponse.json();
            // console.log("data from response:", data);
            const filelink = `https://f005.backblazeb2.com/file/fishersofmen/${data.fileName}`

            if (location === "profileimages") {
            // update user as well as AuthContext
            await supabase.auth.updateUser({ data: { imgurl: filelink } })
            const { error } = await supabase.from(metadata.role === 'Administrator' ? "administrators" :
                metadata.role === 'Instructor' ? 'instructors' :
                metadata.role === 'Worksite' ? 'worksites' : metadata.role === 'Business' ? 'businesses' :
                metadata.role === 'Student' && 'students'  
            ).update({ imgurl: filelink }).match({ email: metadata.email });
            if (error) {
                console.error("Error inserting file into database:", error);
                throw new Error("Error inserting file into database");
            }
            return { link: filelink };
            }
        } else {
            console.error('File upload failed:', uploadResponse.status);
            // Handle the error here
            throw new Error('File upload failed');
        }
    } catch (error) {
        console.error('Error during file upload:', error);
        // Return false on error
        return false;
    }
}

export const calculateSHA1 = async (blob) => {
    return new Promise(async (resolve, reject) => {
        // Convert the blob to an ArrayBuffer
        const arrayBuffer = await new Response(blob).arrayBuffer();

        // Convert the ArrayBuffer to a Uint8Array
        const data = new Uint8Array(arrayBuffer);

        // Calculate the SHA-1 hash
        const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA1,
            Array.from(data).map((b) => String.fromCharCode(b)).join(''),
            { encoding: Crypto.CryptoEncoding.HEX }
        );

        resolve(digest);
        // Calculate the SHA-1 hash
        // const crypto = window.crypto.subtle || window.crypto.webkitSubtle;
        // crypto.digest('SHA-1', data).then((hashBuffer) => {
        //     const hashArray = Array.from(new Uint8Array(hashBuffer));
        //     const hashHex = hashArray.map(byte => byte.toString(16).padStart(2, '0')).join('');
        //     resolve(hashHex);
        // })
        // .catch(error => {
        //     reject(error);
        // });
    });
}