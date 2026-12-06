import { v2 as cloudinary } from "cloudinary"

// File storage = Cloudinary, with private ("authenticated") delivery: a file can only be opened through a
// short-lived signed link that this server hands to a project member. Set in server/.env:
//   CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
// Browsers upload straight to Cloudinary with a signature from here, so files never pass through this server
// (serverless hosts limit request bodies to a few MB).
// This module is the only place that talks to Cloudinary, so swapping provider means rewriting just this file.

export const storageConfigured = () =>
    Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET)

const configure = () => cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
})

const nowSeconds = () => Math.round(Date.now() / 1000)

// Everything the browser needs to upload ONE file to exactly this public id, as a private asset
export const createUploadSignature = ({ publicId, resourceType }) => {
    configure()
    const timestamp = nowSeconds()
    const params = { public_id: publicId, timestamp, type: "authenticated" }
    return {
        uploadUrl: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`,
        apiKey: process.env.CLOUDINARY_API_KEY,
        timestamp,
        type: "authenticated",
        publicId,
        signature: cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET),
    }
}

// What Cloudinary actually stored (so sizes are never taken from the browser). null = nothing there.
export const inspectUpload = async (publicId, resourceType) => {
    configure()
    try {
        const resource = await cloudinary.api.resource(publicId, { resource_type: resourceType, type: "authenticated" })
        return { bytes: resource.bytes, format: resource.format ?? null }
    } catch (error) {
        if ((error?.error?.http_code ?? error?.http_code) === 404) return null
        throw error
    }
}

// A link that works for 5 minutes and downloads (never renders inline)
export const signedDownloadUrl = ({ publicId, resourceType, format }) => {
    configure()
    return cloudinary.utils.private_download_url(publicId, format || "", {
        resource_type: resourceType, type: "authenticated", attachment: true, expires_at: nowSeconds() + 300,
    })
}

export const deleteFile = async (publicId, resourceType) => {
    configure()
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType, type: "authenticated", invalidate: true })
}
