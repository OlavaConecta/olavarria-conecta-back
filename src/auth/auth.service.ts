import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { AdminService } from '../admin/admin.service';
import { ComerciosService } from 'src/comercios/comercios.service';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import { Resend } from 'resend';

@Injectable()
export class AuthService {
  constructor(
    private readonly adminService: AdminService,
    private readonly comerciosService: ComerciosService,
    private readonly jwtService: JwtService
  ) { }
  async login(user: any, type: 'admin' | 'comercio') {
    console.log("👀 OBJETO USER QUE LLEGA AL LOGIN:", user);
    const payload = {
      sub: user.id,
      email: user.email || user.nombreUsuario,
      roles: [type]
    };

    // Evaluamos si necesita onboarding solo si es un comercio y tiene una tienda con nombre por defecto
    let necesitaOnboarding = false;
    if (type === 'comercio') {
      // Una tienda está completa si existe, su nombre NO es genérico y tiene dirección cargada.
      const tieneTiendaValida = user.tienda && 
                                user.tienda.nombre && 
                                user.tienda.nombre.trim() !== '' && 
                                user.tienda.nombre !== 'Mi Local' && 
                                user.tienda.direccion;
      const esUsuarioAntiguo = user.nombreLocal && 
                               user.nombreLocal.trim() !== '' && 
                               user.nombreLocal !== 'Mi Local';
                        
      // Si la tienda NO es válida/completa, entonces SÍ necesita onboarding
      necesitaOnboarding = !(tieneTiendaValida || esUsuarioAntiguo);
    }
    return {
      id: user.id,
      email: user.email || user.nombreUsuario,
      role: type,
      necesitaOnboarding: necesitaOnboarding,
      access_token: this.jwtService.sign(payload),
    };
  }

  async validateUser(email: string, contrasena: string): Promise<any> {
    console.log('datos que llegan del front', email, contrasena);
    // 1. Buscamos al admin por email
    const admin = await this.adminService.findOneByEmail(email);
    //2 ver que trajo la db
    console.log('admin encontrado en la DB', admin);
    if (!admin) {
      console.log('admin no encontrado', admin)
      throw new UnauthorizedException('El email no existe');
    }

    // 2. Comparamos la contraseña plana con el hash de la DB
    const isMatch = await bcrypt.compare(contrasena, admin.contrasena);

    if (!isMatch) {
      throw new UnauthorizedException('Contraseña incorrecta');
    }

    // 3. Si todo está bien, devolvemos el admin (sin la contraseña)
    const { contrasena: _, ...result } = admin;
    return result;
  }
  // --- VALIDACIÓN DE COMERCIO (Nueva para Tecnomanía y otros) ---
  async validateComercio(nombreUsuario: string, contrasena: string): Promise<any> {
    
    const identificadorLimpio = nombreUsuario.trim().toLocaleLowerCase();

    // 1. Buscamos por nombre de usuario en lugar de email
    const comercio = await this.comerciosService.findOneByNombreUsuario(identificadorLimpio);

    if (!comercio) {
      throw new UnauthorizedException('El nombre de usuario no existe');
    }

    // 2. Comparamos con bcrypt
    const isMatch = await bcrypt.compare(contrasena, comercio.contrasena);
    console.log('¿La contraseña coincide?', isMatch);
    if (!isMatch) {
      throw new UnauthorizedException('Contraseña incorrecta');
    }

    // 3. Devolvemos el comercio sin la pass
    const { contrasena: _, ...result } = comercio;
    return result;
  }

  // Fíjate que eliminé 'email: string;' de los parámetros
async registrarComercio(body: {
    nombreUsuario: string;
    contrasena: string
  }) {
  
      const emailLimpio = body.nombreUsuario?.trim().toLowerCase();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailLimpio || !emailRegex.test(emailLimpio)) {
    throw new BadRequestException('Ingresá un correo electrónico válido.');
  }

  if (!body.contrasena || body.contrasena.length < 6) {
    throw new BadRequestException('La contraseña debe tener al menos 6 caracteres.');
  }
    
    // Directamente le pasamos los datos en texto plano al servicio de comercios
    const nuevoComercio = await this.comerciosService.create({
      nombreUsuario: emailLimpio,
      contrasena: body.contrasena,

  
    });

    // Devolvemos el resultado sin la contraseña
    const { contrasena: _, ...result } = nuevoComercio;
    return result;
  }
  async solicitarRecuperacionPassword(email: string) {
    const mensajeGenerico = {
      message: 'Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña.',
    };

    const emailLimpio = email?.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailLimpio || !emailRegex.test(emailLimpio)) {
      return mensajeGenerico;
    }

    const comercio = await this.comerciosService.findOneByNombreUsuario(emailLimpio);
    if (!comercio) {
      return mensajeGenerico;
    }

    const tokenPlano = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(tokenPlano).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutos

    await this.comerciosService.guardarTokenRecuperacion(comercio.id, tokenHash, expiresAt);

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const enlaceRecuperacion = `${frontendUrl}/restablecer-password?token=${tokenPlano}`;

    const resendApiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM || 'Olavarría Conecta <no-reply@olavarriaconecta.com>';

    if (!resendApiKey) {
      console.error('Falta RESEND_API_KEY en las variables de entorno');
      return mensajeGenerico;
    }

    const resend = new Resend(resendApiKey);

    try {
      await resend.emails.send({
        from: fromEmail,
        to: emailLimpio,
        subject: 'Recuperar contraseña - Olavarría Conecta',
        html: `
          <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
            <h2>Recuperación de contraseña</h2>
            <p>Recibimos una solicitud para restablecer la contraseña de tu comercio en <strong>Olavarría Conecta</strong>.</p>
            <p>Hacé clic en el siguiente botón para crear una nueva contraseña (el enlace vence en 30 minutos):</p>
            <p style="margin: 24px 0;">
              <a href="${enlaceRecuperacion}" style="background-color: #1d4ed8; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">
                Restablecer contraseña
              </a>
            </p>
            <p style="color: #666; font-size: 13px;">Si no solicitaste este cambio, podés ignorar este correo.</p>
          </div>
        `,
      });
    } catch (error) {
      console.error('Error enviando correo con Resend:', error);
    }

    return mensajeGenerico;
  }

  async restablecerPassword(token: string, nuevaContrasena: string) {
    if (!token || !token.trim()) {
      throw new BadRequestException('El token de recuperación es obligatorio.');
    }

    if (!nuevaContrasena || nuevaContrasena.length < 6) {
      throw new BadRequestException('La contraseña debe tener al menos 6 caracteres.');
    }

    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const comercio = await this.comerciosService.findByResetTokenHash(tokenHash);

    if (!comercio) {
      throw new BadRequestException('El enlace de recuperación es inválido o ha expirado.');
    }

    await this.comerciosService.actualizarContrasena(comercio.id, nuevaContrasena);

    return {
      message: 'Contraseña actualizada correctamente. Ya podés iniciar sesión.',
    };
  }
}
