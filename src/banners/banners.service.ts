import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Banner } from './entities/banner.entity';
import { CloudinaryService } from '../cloudinary/cloudinary.service';

export interface CreateBannerInput {
  titulo?: string | null;
  imagenDesktopUrl: string;
  imagenDesktopPublicId?: string | null;
  imagenMobileUrl?: string | null;
  imagenMobilePublicId?: string | null;
  orden?: number;
  activo?: boolean;
}

export interface UpdateBannerInput {
  titulo?: string | null;
  orden?: number;
  activo?: boolean;
}

@Injectable()
export class BannersService {
  constructor(
    @InjectRepository(Banner)
    private readonly bannerRepo: Repository<Banner>,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  private extraerPublicId(url?: string | null): string | null {
    if (!url) return null;
    const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/);
    return match ? match[1] : null;
  }

  async findActivos(): Promise<Banner[]> {
    return this.bannerRepo.find({
      where: { activo: true },
      order: { orden: 'ASC', id: 'DESC' },
    });
  }

  async findAllAdmin(): Promise<Banner[]> {
    return this.bannerRepo.find({
      order: { orden: 'ASC', id: 'DESC' },
    });
  }

  async create(data: CreateBannerInput): Promise<Banner> {
    const desktopPublicId =
      data.imagenDesktopPublicId ?? this.extraerPublicId(data.imagenDesktopUrl);
    const mobilePublicId =
      data.imagenMobilePublicId ?? this.extraerPublicId(data.imagenMobileUrl);

    const nuevoBanner = this.bannerRepo.create({
      titulo: data.titulo ?? null,
      imagenDesktopUrl: data.imagenDesktopUrl,
      imagenDesktopPublicId: desktopPublicId,
      imagenMobileUrl: data.imagenMobileUrl ?? null,
      imagenMobilePublicId: mobilePublicId,
      orden: data.orden ?? 0,
      activo: data.activo ?? true,
    });

    return this.bannerRepo.save(nuevoBanner);
  }

  async update(id: number, data: UpdateBannerInput): Promise<Banner> {
    const banner = await this.bannerRepo.findOne({ where: { id } });
    if (!banner) {
      throw new NotFoundException(`Banner #${id} no encontrado`);
    }

    if (data.titulo !== undefined) banner.titulo = data.titulo;
    if (data.orden !== undefined) banner.orden = data.orden;
    if (data.activo !== undefined) banner.activo = data.activo;

    return this.bannerRepo.save(banner);
  }

  async reordenar(ids: number[]): Promise<{ updated: boolean }> {
    if (!Array.isArray(ids) || ids.length === 0) {
      return { updated: true };
    }

    for (let i = 0; i < ids.length; i++) {
      await this.bannerRepo.update(ids[i], { orden: i });
    }

    return { updated: true };
  }

  async remove(id: number): Promise<{ deleted: boolean; id: number }> {
    const banner = await this.bannerRepo.findOne({ where: { id } });
    if (!banner) {
      throw new NotFoundException(`Banner #${id} no encontrado`);
    }

    const desktopPublicId =
      banner.imagenDesktopPublicId || this.extraerPublicId(banner.imagenDesktopUrl);
    const mobilePublicId =
      banner.imagenMobilePublicId || this.extraerPublicId(banner.imagenMobileUrl);

    try {
      if (desktopPublicId) {
        const resDesktop = await this.cloudinaryService.deleteFile(desktopPublicId);
        console.log('Cloudinary delete desktop:', desktopPublicId, resDesktop);
      }
      if (mobilePublicId) {
        const resMobile = await this.cloudinaryService.deleteFile(mobilePublicId);
        console.log('Cloudinary delete mobile:', mobilePublicId, resMobile);
      }
    } catch (error) {
      console.warn(`No se pudo eliminar imagen de Cloudinary para banner #${id}:`, error);
    }

    await this.bannerRepo.remove(banner);
    return { deleted: true, id };
  }
}