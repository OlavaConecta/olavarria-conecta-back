import { Categoria } from "src/categorias/entities/categoria.entity";
import { Comercio } from "src/comercios/entities/comercio.entity";
import { Tienda } from "src/tiendas/entities/tienda.entity";
import { Column, Entity, JoinColumn, PrimaryGeneratedColumn, ManyToOne } from "typeorm";


@Entity()
export class Producto {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    titulo: string;

    @Column()
    descripcion: string;

    @Column('decimal', { precision: 10, scale: 2 })
    precio: number;

    @Column({ type: 'longtext', nullable: true })
    imagen: string;

    @ManyToOne(() => Tienda, (tienda) => tienda.productos)
    @JoinColumn({ name: 'tiendaId' })
    tienda: Tienda;

    @ManyToOne(() => Categoria, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'categoriaId' })
    categoria: Categoria;

    @Column({ nullable: true })
    categoriaId: number;


    @Column()
    comercioId: number; // El campo físico en la tabla
}
