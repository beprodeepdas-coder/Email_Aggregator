import AWS from "aws-sdk";
import fs from "fs";

AWS.config.update({
    accessKeyId: String(process.env.AWS_S3_ACCESS_KEY_ID),
    secretAccessKey: String(process.env.AWS_S3_SECRET_ACCESS_KEY),
});

const s3BucketName: string = String(
    process.env.AWS_S3_BUCKET_NAME ?? "_default"
);

const uploadFile = async (file: Express.Multer.File) => {
    try {
        const putObject: AWS.S3.PutObjectRequest = {
            Bucket: s3BucketName,
            Key: file.filename,
            Body: fs.createReadStream(file.path),
        };
        const options: AWS.S3.ManagedUpload.ManagedUploadOptions = {
            params: putObject,
        };
        const upload: AWS.S3.ManagedUpload = new AWS.S3.ManagedUpload(options);
        const asset: AWS.S3.ManagedUpload.SendData = await upload.promise();
        fs.unlinkSync(file.path);
        return asset;
    } catch (error) {
        console.log(error);
        return null;
    }
};

const getFile = async (s3Key: string) => {
    const s3 = new AWS.S3();
    var params = { Bucket: s3BucketName, Key: s3Key };
    try {
        const { Body } = await s3.getObject(params).promise();
        return Body;
    } catch {
        throw new Error("File not found in AWS S3");
    }
};

export { getFile, uploadFile };
