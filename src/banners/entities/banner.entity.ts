import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('banners')
export class Banner {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 150, nullable: true })
  titulo: string | null;

  @Column({ type: 'varchar', length: 500 })
  imagenDesktopUrl: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  imagenDesktopPublicId: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  imagenMobileUrl: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  imagenMobilePublicId: string | null;

  @Column({ type: 'int', default: 0 })
  orden: number;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
