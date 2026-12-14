import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  ParseIntPipe,
  BadRequestException,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { BannersService } from './banners.service';
import type { UpdateBannerInput } from './banners.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';

@Controller('banners')
export class BannersController {
  constructor(
    private readonly bannersService: BannersService,
    private readonly cloudinaryService: CloudinaryService,
  ) { }

  @Get()
  getPublicBanners() {
    return this.bannersService.findActivos();
  }

  @Get('admin')
  getAdminBanners() {
    return this.bannersService.findAllAdmin();
  }

  @Post()
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'imagenDesktop', maxCount: 1 },
        { name: 'imagenMobile', maxCount: 1 },
      ],
      {
        storage: memoryStorage(),
        limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB por imagen
      },
    ),
  )
  async createBanner(
    @UploadedFiles()
    files: {
      imagenDesktop?: Express.Multer.File[];
      imagenMobile?: Express.Multer.File[];
    },
    @Body()
    body: {
      titulo?: string;
      orden?: string | number;
      activo?: string | boolean;
    },
  ) {
    const desktopFile = files?.imagenDesktop?.[0];
    const mobileFile = files?.imagenMobile?.[0];

    if (!desktopFile) {
      throw new BadRequestException('Debés subir la imagen para PC (imagenDesktop)');
    }

    const imagenDesktopUrl = await this.cloudinaryService.uploadFile(desktopFile);
    const imagenMobileUrl = mobileFile
      ? await this.cloudinaryService.uploadFile(mobileFile)
      : null;

    const ordenNum = body.orden !== undefined ? Number(body.orden) : 0;
    const activoBool =
      body.activo === undefined
        ? true
        : body.activo === true || body.activo === 'true';

    return this.bannersService.create({
      titulo: body.titulo?.trim() || null,
      imagenDesktopUrl,
      imagenMobileUrl,
      orden: Number.isNaN(ordenNum) ? 0 : ordenNum,
      activo: activoBool,
    });
  }
//esto es para reordenar los banners
  @Patch('reorder')
  reorderBanners(@Body('ordenIds') ordenIds: number[]) {
    return this.bannersService.reordenar(ordenIds);
  }

  @Patch(':id')
  updateBanner(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateBannerInput,
  ) {
    return this.bannersService.update(id, body);
  }


  @Delete(':id')
  deleteBanner(@Param('id', ParseIntPipe) id: number) {
    return this.bannersService.remove(id);
  }
}