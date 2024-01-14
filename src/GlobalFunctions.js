export default {
    hideNavBar: (navigation) => {
        navigation.setOptions({
            tabBarStyle: {
              display: "none",
            }
        });
    },
    uploadFileToBackblaze: async (file, location, replace) => {
        try {
        let metadata = await checkMetadata();
        // console.log("file is:", file)
        const sha1Checksum = await calculateSHA1(await readFileContent(file));
    
        const detailsResponse = await fetch(`${baseUrl}/uploaddetails`);
        if (!detailsResponse.ok) {
            console.error('Failed to get upload details:', detailsResponse.status);
            throw new Error('Failed to get upload details');
        }
            
        const fileName = location + "/" + (location === "profileimages" ? metadata.uid + ".jpeg" : file.name);
        const details = await detailsResponse.json();
        // console.log("response:", details);
    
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
            const filelink = `https://f005.backblazeb2.com/file/acewisefiles/${data.fileName}`
    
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
    },
    calculateSHA1: async (fileContent) => {
        return new Promise((resolve, reject) => {
        // Convert the ArrayBuffer to a Uint8Array
        const data = new Uint8Array(fileContent);
    
        // Calculate the SHA-1 hash
        const crypto = window.crypto.subtle || window.crypto.webkitSubtle;
        crypto.digest('SHA-1', data).then((hashBuffer) => {
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            const hashHex = hashArray.map(byte => byte.toString(16).padStart(2, '0')).join('');
            resolve(hashHex);
        }).catch(error => {
            reject(error);
        });
        });
    },
    readFileContent: async (file) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
        
            reader.onload = (event) => {
                resolve(event.target.result);
            };
        
            reader.onerror = (event) => {
                reject(event.target.error);
            };
        
            reader.readAsArrayBuffer(file);
        });
    }
}