import { randomUUID } from 'node:crypto';
import * as path from 'node:path';
import { Readable } from 'node:stream';
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);

  constructor(private readonly configService: ConfigService) {
    cloudinary.config({
      cloud_name: this.configService.getOrThrow<string>('CLOUDINARY_CLOUD_NAME'),
      api_key: this.configService.getOrThrow<string>('CLOUDINARY_API_KEY'),
      api_secret: this.configService.getOrThrow<string>('CLOUDINARY_SECRET_KEY'),
    });
  }

  async uploadProductImage(file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Image file is required under field "product"');
    }

    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        `Unsupported file type "${file.mimetype}". Allowed: JPEG, PNG, WebP`,
      );
    }

    const result = await this.uploadSingleBuffer(file);

    return {
      success: true,
      url: result.secure_url,
      secure_url: result.secure_url,
      public_id: result.public_id,
    };
  }

  async uploadProductImages(files: Express.Multer.File[]) {
    if (!Array.isArray(files) || files.length === 0) {
      throw new BadRequestException(
        'At least one image file is required under field "images".',
      );
    }

    if (files.length > 6) {
      throw new BadRequestException(
        'You can upload at most 6 images per request.',
      );
    }

    // Validate every file before uploading any so bad batches fail cleanly without orphans.
    for (const file of files) {
      if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
        throw new BadRequestException(
          `Unsupported file type "${file.mimetype}" for "${file.originalname}". Allowed: JPEG, PNG, WebP`,
        );
      }
    }

    const settled = await Promise.allSettled(
      files.map((file) => this.uploadSingleBuffer(file)),
    );

    const failed = settled.find((r) => r.status === 'rejected');
    if (failed) {
      const failedCount = settled.filter((r) => r.status === 'rejected').length;
      throw new InternalServerErrorException(
        `Failed to upload ${failedCount} of ${files.length} image(s) to Cloudinary. Please try again.`,
      );
    }

    const image_urls = settled.map(
      (r) => (r as PromiseFulfilledResult<UploadApiResponse>).value.secure_url,
    );

    return {
      success: true,
      image_urls,
    };
  }

  private async uploadSingleBuffer(
    file: Express.Multer.File,
  ): Promise<UploadApiResponse> {
    const baseName = path
      .parse(file.originalname)
      .name.toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);

    const uniquePublicId = `crownmode/${baseName || 'product'}-${randomUUID()}`;
    return this.streamToCloudinary(file.buffer, uniquePublicId);
  }

  private streamToCloudinary(
    buffer: Buffer,
    publicId: string,
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          resource_type: 'image',
          public_id: publicId,
          overwrite: false,
        },
        (error, result) => {
          if (error || !result) {
            this.logger.error('Cloudinary upload failed', error?.message);
            return reject(
              new InternalServerErrorException('Failed to upload image'),
            );
          }
          resolve(result);
        },
      );

      const readable = new Readable();
      readable.push(buffer);
      readable.push(null);
      readable.pipe(uploadStream);
    });
  }
}
