from datetime import datetime
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import Column, Integer, String, Float, Text, Boolean, text, UniqueConstraint
from sqlalchemy.orm import relationship, backref
from sqlalchemy.ext.hybrid import hybrid_property
from decimal import Decimal
from sqlalchemy.dialects.mysql import BIGINT, LONGTEXT

db = SQLAlchemy()

class Rol(db.Model):
    __tablename__ = 'rol'

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(50), unique=True, nullable=False)

    permisos_asignados = db.relationship(
        "RolPermiso",
        back_populates="rol",
        lazy="joined"
    )

    consultores = db.relationship("Consultor", back_populates="rol_obj")

    def __repr__(self):
        return f"<Rol id={self.id} nombre={self.nombre!r}>"

class Equipo(db.Model):
    __tablename__ = 'equipo'

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(50), unique=True, nullable=False)

    permisos_asignados = db.relationship(
        "EquipoPermiso",
        back_populates="equipo",
        lazy="joined"
    )

    consultores = db.relationship("Consultor", back_populates="equipo_obj")

    def __repr__(self):
        return f"<Equipo id={self.id} nombre={self.nombre!r}>"

class Horario(db.Model):
    __tablename__ = 'horario'
    id = db.Column(db.Integer, primary_key=True)
    rango = db.Column(db.String(20), unique=True, nullable=False)

consultor_modulo = db.Table(
    'consultor_modulo',
    db.Column('consultor_id', db.Integer, db.ForeignKey('consultor.id'), primary_key=True),
    db.Column('modulo_id', db.Integer, db.ForeignKey('modulo.id'), primary_key=True),
    mysql_charset='utf8mb4',
    mysql_collate='utf8mb4_unicode_ci'
)

class Modulo(db.Model):
    __tablename__ = 'modulo'
    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(100), nullable=False, unique=True)

    consultores = relationship(
        'Consultor',
        secondary=consultor_modulo,
        back_populates='modulos',
        lazy='subquery'
    )

    perfiles = relationship(
        "ModuloPerfil",
        back_populates="modulo",
        cascade="all, delete-orphan",
        lazy="select"
    )

cargo_especialidad = db.Table(
    'cargo_especialidad',
    db.Column('cargo_id', db.Integer, db.ForeignKey('cargo.id', ondelete='CASCADE'), primary_key=True),
    db.Column('especialidad_id', db.Integer, db.ForeignKey('especiales.id', ondelete='RESTRICT'), primary_key=True),
)

especialidad_modulo = db.Table(
    'especialidad_modulo',
    db.Column('especialidad_id', db.Integer, db.ForeignKey('especiales.id', ondelete='CASCADE'), primary_key=True),
    db.Column('modulo_id', db.Integer, db.ForeignKey('modulo.id', ondelete='RESTRICT'), primary_key=True),
)

class Especialidad(db.Model):
    __tablename__ = 'especiales'
    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(150), nullable=False, unique=True)
    modulo_id = db.Column(db.Integer, db.ForeignKey('modulo.id', ondelete='RESTRICT'), nullable=False)
    modulo_obj = relationship('Modulo', lazy='joined')
    modulos = relationship('Modulo', secondary=especialidad_modulo, lazy='selectin')
    cargos = relationship('Cargo', secondary=cargo_especialidad, back_populates='especialidades')

class Cargo(db.Model):
    __tablename__ = 'cargo'
    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(100), unique=True, nullable=False)
    perfil_id = db.Column(db.Integer, db.ForeignKey('perfil.id', ondelete='RESTRICT'), nullable=True)
    perfil_obj = relationship('Perfil', lazy='joined')
    especialidades = relationship('Especialidad', secondary=cargo_especialidad,
                                  back_populates='cargos', lazy='selectin')
    consultores = relationship('Consultor', back_populates='cargo_obj', passive_deletes='all')

consultor_especialidad = db.Table(
    'consultor_especialidad',
    db.Column('consultor_id', db.Integer, db.ForeignKey('consultor.id', ondelete='CASCADE'), primary_key=True),
    db.Column('especialidad_id', db.Integer, db.ForeignKey('especiales.id', ondelete='RESTRICT'), primary_key=True),
)

class Consultor(db.Model):
    __tablename__ = 'consultor'

    id = db.Column(db.Integer, primary_key=True)

    usuario = db.Column(db.String(50), unique=True, nullable=False)
    nombre = db.Column(db.String(100), nullable=False)
    cedula = db.Column(db.String(30), unique=True, nullable=True)
    password = db.Column(db.Text, nullable=False)

    cargo_id = db.Column(db.Integer, db.ForeignKey('cargo.id', ondelete='RESTRICT'), nullable=True)
    cargo_obj = relationship('Cargo', back_populates='consultores')

    rol_id = db.Column(db.Integer, db.ForeignKey('rol.id', ondelete='SET NULL'))
    equipo_id = db.Column(db.Integer, db.ForeignKey('equipo.id', ondelete='SET NULL'))
    horario_id = db.Column(db.Integer, db.ForeignKey('horario.id', ondelete='SET NULL'))
    modulo_id = db.Column(db.Integer, db.ForeignKey('modulo.id', ondelete='SET NULL'))

    rol_obj = relationship('Rol', back_populates='consultores')
    equipo_obj = relationship('Equipo', back_populates='consultores')
    horario_obj = relationship('Horario', backref=backref('consultores', lazy='joined'))
    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))

    modulos = relationship(
        'Modulo',
        secondary=consultor_modulo,
        back_populates='consultores'
    )

    especialidades = relationship('Especialidad', secondary=consultor_especialidad, lazy='selectin')

    registros = relationship(
        'Registro',
        back_populates='consultor',
        lazy=True
    )

    permisos_especiales = relationship(
        "ConsultorPermiso",
        back_populates="consultor",
        lazy="joined"
    )

    perfiles = relationship(
        "ConsultorPerfil",
        back_populates="consultor",
        cascade="all, delete-orphan",
        lazy="select"
    )

class Registro(db.Model):
    __tablename__ = 'registro'

    id = db.Column(db.Integer, primary_key=True)

    fecha = db.Column(db.String(20), nullable=False)
    cliente = db.Column(db.String(100), nullable=False)

    nro_caso_cliente = db.Column(db.String(50))
    nro_caso_interno = db.Column(db.String(50))
    nro_caso_escalado = db.Column(db.String(50))

    tarea_id = db.Column(db.Integer, db.ForeignKey('tareas.id'))
    tarea = relationship('Tarea', backref='registros')

    ocupacion_id = db.Column(db.Integer, db.ForeignKey('ocupaciones.id'))
    ocupacion = relationship('Ocupacion', backref='registros')

    tipo_tarea = db.Column(db.String(200))

    hora_inicio = db.Column(db.String(10))
    hora_fin = db.Column(db.String(10))
    tiempo_invertido = db.Column(db.Float)

    actividad_malla = db.Column(db.String(50))
    oncall = db.Column(db.String(100))
    desborde = db.Column(db.String(100))

    tiempo_facturable = db.Column(db.Float)
    horas_adicionales = db.Column(db.String(10))
    descripcion = db.Column(db.Text)

    total_horas = db.Column(db.Float)

    equipo = db.Column(db.String(50))
    modulo = db.Column(db.String(100))
    horario_trabajo = db.Column(db.String(20))
    bloqueado = db.Column(db.Boolean, default=False)
    split_group = db.Column(db.String(36), nullable=True, index=True)
    split_tipo = db.Column(db.String(20), nullable=False, default='NORMAL')

    proyecto_id = db.Column(
        db.Integer,
        db.ForeignKey("proyecto.id", ondelete="SET NULL"),
        nullable=True
    )
    proyecto = relationship("Proyecto", lazy="joined")

    fase_proyecto_id = db.Column(
        db.BigInteger,
        db.ForeignKey("proyecto_fase.id", ondelete="SET NULL"),
        nullable=True
    )
    fase_proyecto = relationship("ProyectoFase", lazy="joined")

    usuario_consultor = db.Column(
        db.String(50),
        db.ForeignKey('consultor.usuario')
    )

    consultor = relationship(
        'Consultor',
        back_populates='registros',
        primaryjoin="Registro.usuario_consultor == Consultor.usuario"
    )


class BaseRegistro(db.Model):
    __tablename__ = 'base_registro'
    id = Column(Integer, primary_key=True)

    fecha = Column(String(50))
    modulo = Column(String(120))
    cliente = Column(String(200))
    nro_caso_cliente = Column(String(120))
    nro_caso_interno = Column(String(120))
    tipo_tarea = Column(String(200))
    consultor = Column(String(200))
    hora_inicio = Column(String(20))
    hora_fin = Column(String(20))
    tiempo_invertido = Column(String(20))
    tiempo_facturable = Column(Float)
    horas_adicionales = Column(Float)
    descripcion = Column(Text)
    consolidado_cliente = Column(String(200))
    dia = Column(Integer)
    mes = Column(Integer)
    anio = Column(Integer)
    ocupacion_azure = Column(String(600))
    tarea_azure = Column(String(600))
    horas_convertidas = Column(Float)
    promedio = Column(Float)
    extemporaneo = Column(String(50))
    equipo = Column(String(120))

class Login(db.Model):
    __tablename__ = 'login_sessions'

    id = db.Column(db.Integer, primary_key=True)
    consultor_id = db.Column(db.Integer, db.ForeignKey('consultor.id'), nullable=False)
    usuario = db.Column(db.String(100), nullable=False)
    horario_asignado = db.Column(db.String(20))
    ip_address = db.Column(db.String(45))
    user_agent = db.Column(db.Text)
    fecha_login = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    fecha_logout = db.Column(db.DateTime)
    token = db.Column(db.String(255), unique=True, index=True)
    activo = db.Column(db.Boolean, default=True)

    consultor = relationship('Consultor', backref=backref('logins', lazy=True))

class Oportunidad(db.Model):
    __tablename__ = "oportunidades"

    id = db.Column(db.Integer, primary_key=True)
    nombre_cliente = db.Column(db.String(255))
    servicio = db.Column(db.String(255))
    fecha_creacion = db.Column(db.Date)
    semestre = db.Column(db.String(32))
    tipo_cliente = db.Column(db.String(100))
    tipo_solicitud = db.Column(db.String(100))
    caso_sm = db.Column(db.String(100))
    fecha_cierre_sm = db.Column(db.Date)
    salesforce = db.Column(db.String(100))
    ultimos_6_meses = db.Column(db.String(20))
    ultimo_mes = db.Column(db.String(20))
    retraso = db.Column(db.String(50))
    estado_oferta = db.Column(db.String(100))
    resultado_oferta = db.Column(db.String(100))
    calificacion_oportunidad = db.Column(db.String(100))
    origen_oportunidad = db.Column(db.String(100))
    direccion_comercial = db.Column(db.String(255))
    gerencia_comercial = db.Column(db.String(255))
    comercial_asignado = db.Column(db.String(255))
    consultor_comercial = db.Column(db.String(255))
    comercial_asignado_hitss = db.Column(db.String(255))
    observaciones = db.Column(db.Text)
    categoria_perdida = db.Column(db.String(255))
    subcategoria_perdida = db.Column(db.String(255))
    fecha_entrega_oferta_final = db.Column(db.Date)
    vigencia_propuesta = db.Column(db.Date)
    fecha_aceptacion_oferta = db.Column(db.Date)
    tipo_moneda = db.Column(db.String(10))
    otc = db.Column(db.BigInteger)
    mrc = db.Column(db.BigInteger)
    mrc_normalizado = db.Column(db.BigInteger)
    valor_oferta_claro = db.Column(db.BigInteger)
    duracion = db.Column(db.String(50))
    pais = db.Column(db.String(100))
    fecha_cierre_oportunidad = db.Column(db.Date)
    codigo_prc = db.Column(db.String(100))
    fecha_firma_aos = db.Column(db.Date)
    pm_asignado_claro = db.Column(db.String(255))
    pm_asignado_hitss = db.Column(db.String(255))
    descripcion_ot = db.Column(db.Text)
    num_enlace = db.Column(db.String(100))
    num_incidente = db.Column(db.String(100))
    num_ot = db.Column(db.String(100))
    estado_ot = db.Column(db.String(100))
    proyeccion_ingreso = db.Column(db.Date)
    fecha_compromiso = db.Column(db.Date)
    fecha_cierre = db.Column(db.Date)
    estado_proyecto = db.Column(db.String(100))
    anio_creacion_ot = db.Column(db.String(10))
    fecha_acta_cierre_ot = db.Column(db.Date)
    seguimiento_ot = db.Column(db.Text)
    tipo_servicio = db.Column(db.String(255))
    semestre_ejecucion = db.Column(db.String(32))
    publicacion_sharepoint = db.Column(db.String(255))

    # Enlaces/documentos de gestión. Se dejan como texto libre porque pueden
    # contener URLs completas de SharePoint u otras plataformas internas.
    acceso_sharepoint = db.Column(db.Text, nullable=True)
    acceso_aos = db.Column(db.Text, nullable=True)
    acceso_ot = db.Column(db.Text, nullable=True)
    borrador_contrato = db.Column(db.Text, nullable=True)
    contrato_oficial = db.Column(db.Text, nullable=True)

    mostrar_dashboard = db.Column(
        db.String(10),
        nullable=True,
        server_default=text("'SI'"),
    )

    # NUEVO: indicador SI/NO mostrado después de MOSTRAR EN DASHBOARD.
    tiene_codigo_proyecto_evolutivo = db.Column(
        db.String(10),
        nullable=True,
        server_default=text("'NO'"),
    )

    # NUEVO: código que será usado para vincular y crear el registro en Proyectos.
    codigo_proyecto_evolutivo = db.Column(
        db.String(100),
        nullable=True,
    )

    # El indicador se configura en la primera OT; el código lo genera el servidor.
    tiene_codigo_interno = db.Column(
        db.String(10), nullable=False, server_default=text("'NO'"),
    )
    codigo_interno = db.Column(db.String(100), nullable=True)

    tipo_oportunidad = db.Column(
        db.String(30),
        nullable=False,
        server_default=text("'SUBOPORTUNIDAD'"),
    )

    oportunidad_padre_id = db.Column(
        db.Integer,
        db.ForeignKey("oportunidades.id", ondelete="SET NULL"),
        nullable=True,
    )

    codigo_control = db.Column(db.String(30), nullable=True)
    consecutivo_principal = db.Column(db.Integer, nullable=True)
    consecutivo_sub = db.Column(db.Integer, nullable=True)
    cliente_grupo_key = db.Column(db.String(255), nullable=True)

    suboportunidades = relationship(
        "Oportunidad",
        backref=backref("oportunidad_principal", remote_side=[id]),
        foreign_keys=[oportunidad_padre_id],
        lazy="select",
    )

    __table_args__ = (
        db.Index("ix_oportunidades_padre", "oportunidad_padre_id"),
        db.Index(
            "ix_oportunidades_cliente_tipo",
            "cliente_grupo_key",
            "tipo_oportunidad",
        ),
        db.Index(
            "ix_oportunidades_codigo_proyecto_evolutivo",
            "codigo_proyecto_evolutivo",
        ),
    )

    def to_dict(self):
        def serializar_fecha(value):
            return value.isoformat() if value else None

        def serializar_numero(value):
            return int(value) if value is not None else None

        return {
            "id": self.id,
            "nombre_cliente": self.nombre_cliente,
            "servicio": self.servicio,
            "fecha_creacion": serializar_fecha(self.fecha_creacion),
            "semestre": self.semestre,
            "tipo_cliente": self.tipo_cliente,
            "tipo_solicitud": self.tipo_solicitud,
            "caso_sm": self.caso_sm,
            "fecha_cierre_sm": serializar_fecha(self.fecha_cierre_sm),
            "salesforce": self.salesforce,
            "ultimos_6_meses": self.ultimos_6_meses,
            "ultimo_mes": self.ultimo_mes,
            "retraso": self.retraso,
            "estado_oferta": self.estado_oferta,
            "resultado_oferta": self.resultado_oferta,
            "calificacion_oportunidad": self.calificacion_oportunidad,
            "origen_oportunidad": self.origen_oportunidad,
            "direccion_comercial": self.direccion_comercial,
            "gerencia_comercial": self.gerencia_comercial,
            "comercial_asignado": self.comercial_asignado,
            "consultor_comercial": self.consultor_comercial,
            "comercial_asignado_hitss": self.comercial_asignado_hitss,
            "observaciones": self.observaciones,
            "categoria_perdida": self.categoria_perdida,
            "subcategoria_perdida": self.subcategoria_perdida,
            "fecha_entrega_oferta_final": serializar_fecha(
                self.fecha_entrega_oferta_final
            ),
            "vigencia_propuesta": serializar_fecha(self.vigencia_propuesta),
            "fecha_aceptacion_oferta": serializar_fecha(
                self.fecha_aceptacion_oferta
            ),
            "tipo_moneda": self.tipo_moneda,
            "otc": serializar_numero(self.otc),
            "mrc": serializar_numero(self.mrc),
            "mrc_normalizado": serializar_numero(self.mrc_normalizado),
            "valor_oferta_claro": serializar_numero(self.valor_oferta_claro),
            "duracion": self.duracion,
            "pais": self.pais,
            "fecha_cierre_oportunidad": serializar_fecha(
                self.fecha_cierre_oportunidad
            ),
            "codigo_prc": self.codigo_prc,
            "fecha_firma_aos": serializar_fecha(self.fecha_firma_aos),
            "pm_asignado_claro": self.pm_asignado_claro,
            "pm_asignado_hitss": self.pm_asignado_hitss,
            "descripcion_ot": self.descripcion_ot,
            "num_enlace": self.num_enlace,
            "num_incidente": self.num_incidente,
            "num_ot": self.num_ot,
            "estado_ot": self.estado_ot,
            "proyeccion_ingreso": serializar_fecha(self.proyeccion_ingreso),
            "fecha_compromiso": serializar_fecha(self.fecha_compromiso),
            "fecha_cierre": serializar_fecha(self.fecha_cierre),
            "estado_proyecto": self.estado_proyecto,
            "anio_creacion_ot": self.anio_creacion_ot,
            "fecha_acta_cierre_ot": serializar_fecha(self.fecha_acta_cierre_ot),
            "seguimiento_ot": self.seguimiento_ot,
            "tipo_servicio": self.tipo_servicio,
            "semestre_ejecucion": self.semestre_ejecucion,
            "publicacion_sharepoint": self.publicacion_sharepoint,
            "acceso_sharepoint": self.acceso_sharepoint,
            "acceso_aos": self.acceso_aos,
            "acceso_ot": self.acceso_ot,
            "borrador_contrato": self.borrador_contrato,
            "contrato_oficial": self.contrato_oficial,
            "mostrar_dashboard": self.mostrar_dashboard,
            "tiene_codigo_proyecto_evolutivo": (
                self.tiene_codigo_proyecto_evolutivo
            ),
            "codigo_proyecto_evolutivo": self.codigo_proyecto_evolutivo,
            "tiene_codigo_interno": self.tiene_codigo_interno or "NO",
            "codigo_interno": self.codigo_interno,
            "tipo_oportunidad": self.tipo_oportunidad,
            "oportunidad_padre_id": self.oportunidad_padre_id,
            "codigo_control": self.codigo_control,
            "consecutivo_principal": self.consecutivo_principal,
            "consecutivo_sub": self.consecutivo_sub,
            "cliente_grupo_key": self.cliente_grupo_key,
        }


class Cliente(db.Model):
    __tablename__ = 'clientes'

    id = db.Column(db.Integer, primary_key=True)
    nit = db.Column(db.String(50), nullable=False, unique=True)
    razon_social = db.Column(db.String(255), nullable=False)
    alias = db.Column(db.String(255), nullable=True)
    nombre_cliente = db.Column(db.String(255), nullable=False, unique=True)

    def to_dict(self):
        return {
            "id": self.id,
            "nit": self.nit,
            "razon_social": self.razon_social,
            "alias": self.alias,
            "nombre_cliente": self.nombre_cliente,
        }

class Permiso(db.Model):
    __tablename__ = "permiso"

    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(200), unique=True, nullable=False)
    descripcion = db.Column(db.String(300))

    def to_dict(self):
        return {"id": self.id, "codigo": self.codigo, "descripcion": self.descripcion}

class RolPermiso(db.Model):
    __tablename__ = "rol_permiso"
    __table_args__ = (
        db.UniqueConstraint("rol_id", "permiso_id", name="uq_rol_permiso"),
    )

    id = db.Column(db.Integer, primary_key=True)
    rol_id = db.Column(db.Integer, db.ForeignKey("rol.id"), nullable=False)
    permiso_id = db.Column(db.Integer, db.ForeignKey("permiso.id"), nullable=False)

    rol = db.relationship("Rol", back_populates="permisos_asignados")
    permiso = db.relationship("Permiso")

class EquipoPermiso(db.Model):
    __tablename__ = "equipo_permiso"
    __table_args__ = (
        db.UniqueConstraint("equipo_id", "permiso_id", name="uq_equipo_permiso"),
    )

    id = db.Column(db.Integer, primary_key=True)
    equipo_id = db.Column(db.Integer, db.ForeignKey("equipo.id"), nullable=False)
    permiso_id = db.Column(db.Integer, db.ForeignKey("permiso.id"), nullable=False)

    equipo = db.relationship("Equipo", back_populates="permisos_asignados")
    permiso = db.relationship("Permiso")

class ConsultorPermiso(db.Model):
    __tablename__ = "consultor_permiso"
    __table_args__ = (
        db.UniqueConstraint("consultor_id", "permiso_id", name="uq_consultor_permiso"),
    )

    id = db.Column(db.Integer, primary_key=True)
    consultor_id = db.Column(db.Integer, db.ForeignKey("consultor.id"), nullable=False)
    permiso_id = db.Column(db.Integer, db.ForeignKey("permiso.id"), nullable=False)

    consultor = db.relationship("Consultor", back_populates="permisos_especiales")
    permiso = db.relationship("Permiso")

ocupacion_tareas = db.Table(
    "ocupacion_tareas",
    db.Column("ocupacion_id", db.Integer, db.ForeignKey("ocupaciones.id", ondelete="CASCADE"), primary_key=True),
    db.Column("tarea_id", db.Integer, db.ForeignKey("tareas.id", ondelete="CASCADE"), primary_key=True),
    mysql_charset='utf8mb4',
    mysql_collate='utf8mb4_unicode_ci'
)

class Ocupacion(db.Model):
    __tablename__ = "ocupaciones"

    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(20), unique=True, nullable=False)
    nombre = db.Column(db.String(150), nullable=False)
    descripcion = db.Column(db.Text)

    tareas = relationship(
        "Tarea",
        secondary=ocupacion_tareas,
        back_populates="ocupaciones",
        lazy="subquery"
    )

    def to_dict(self):
        return {
            "id": self.id,
            "codigo": self.codigo,
            "nombre": self.nombre,
            "descripcion": self.descripcion,
            "tareas": [t.to_dict_simple() for t in self.tareas]
        }

class Tarea(db.Model):
    __tablename__ = "tareas"

    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(20), unique=True, nullable=False)
    nombre = db.Column(db.String(255), nullable=False)
    descripcion = db.Column(db.Text)

    ocupaciones = relationship(
        "Ocupacion",
        secondary=ocupacion_tareas,
        back_populates="tareas",
        lazy="subquery"
    )

    aliases = relationship("TareaAlias", back_populates="tarea", cascade="all, delete")

    def to_dict(self):
        return {
            "id": self.id,
            "codigo": self.codigo,
            "nombre": self.nombre,
            "descripcion": self.descripcion,
            "ocupaciones": [o.id for o in self.ocupaciones],
            "aliases": [a.to_dict() for a in self.aliases]
        }

    def to_dict_simple(self):
        return {"id": self.id, "codigo": self.codigo, "nombre": self.nombre}

class TareaAlias(db.Model):
    __tablename__ = "tareas_alias"

    id = db.Column(db.Integer, primary_key=True)
    alias = db.Column(db.String(255), nullable=False)

    tarea_id = db.Column(db.Integer, db.ForeignKey("tareas.id"))
    tarea = relationship("Tarea", back_populates="aliases")

    def to_dict(self):
        return {"id": self.id, "alias": self.alias, "tarea_id": self.tarea_id}

class RegistroExcel(db.Model):
    __tablename__ = 'registro_excel'

    id = db.Column(db.Integer, primary_key=True)

    fecha = db.Column(db.Date)
    modulo_nombre = db.Column(db.String(100))
    equipo = db.Column(db.String(20))
    cliente = db.Column(db.String(150))

    nro_caso_cliente = db.Column(db.String(100))
    nro_caso_interno = db.Column(db.String(100))
    nro_caso_escalado_sap = db.Column(db.String(100))

    ocupacion_raw = db.Column(db.String(200))
    ocupacion_id = db.Column(db.Integer, db.ForeignKey('ocupaciones.id'), nullable=True)
    tarea_id = db.Column(db.Integer, db.ForeignKey('tareas.id'), nullable=True)

    tipo_tarea_azure = db.Column(db.String(10))
    tipo_tarea_nombre = db.Column(db.String(150))

    consultor = db.Column(db.String(100))

    hora_inicio = db.Column(db.Time)
    hora_fin = db.Column(db.Time)

    tiempo_invertido = db.Column(db.Float)
    tiempo_facturable = db.Column(db.Float)

    oncall = db.Column(db.String(10))
    desborde = db.Column(db.String(10))
    horas_adicionales = db.Column(db.String(10))

    descripcion = db.Column(db.Text)

class PresupuestoProyecto(db.Model):
    __tablename__ = "presupuesto_proyecto"

    id = db.Column(db.Integer, primary_key=True)
    consultor_id = db.Column(db.Integer, db.ForeignKey("consultor.id"), nullable=False)

    anio = db.Column(db.Integer, nullable=False)
    mes  = db.Column(db.Integer, nullable=False)

    presupuesto_horas = db.Column(db.Float, default=0)

    consultor = relationship("Consultor", backref="presupuesto_proyectos")

class ConsultorPresupuesto(db.Model):
    __tablename__ = "consultor_presupuesto"

    id = db.Column(db.Integer, primary_key=True)
    consultor_id = db.Column(db.Integer, db.ForeignKey("consultor.id"), nullable=False)

    anio = db.Column(db.Integer, nullable=False)
    mes = db.Column(db.Integer, nullable=False)

    vr_perfil = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    horas_base_mes = db.Column(db.Numeric(10, 2), nullable=False, default=160)
    vigente = db.Column(db.Boolean, default=True)

    consultor = db.relationship("Consultor", backref="presupuestos")

    __table_args__ = (
        db.UniqueConstraint("consultor_id", "anio", "mes", name="uq_consultor_presupuesto_periodo"),
    )

##Proyectos
class ProyectoFase(db.Model):
    __tablename__ = "proyecto_fase"

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(120), nullable=False, unique=True)
    orden = db.Column(db.Integer, nullable=False, default=0)
    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))

    proyectos = relationship("Proyecto", back_populates="fase")

    def __repr__(self):
        return f"<ProyectoFase id={self.id} nombre={self.nombre!r}>"


class Proyecto(db.Model):
    __tablename__ = "proyecto"

    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(50), nullable=False, unique=True)
    nombre = db.Column(db.String(180), nullable=False)
    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))

    cliente_id = db.Column(
        db.Integer,
        db.ForeignKey("clientes.id", ondelete="SET NULL"),
        nullable=True
    )
    cliente = relationship("Cliente", lazy="joined")

    fase_id = db.Column(
        db.Integer,
        db.ForeignKey("proyecto_fase.id", ondelete="SET NULL"),
        nullable=True
    )
    fase = relationship("ProyectoFase", back_populates="proyectos")

    oportunidad_id = db.Column(
        db.Integer,
        db.ForeignKey("oportunidades.id", ondelete="SET NULL"),
        nullable=True
    )
    oportunidad = relationship("Oportunidad", lazy="joined")

    tipo_negocio = db.Column(
        db.String(30),
        nullable=False,
        server_default=text("'PROYECTO'")
    )

    codigo_ot_principal = db.Column(db.String(100), nullable=True)

    fecha_inicio_ejecucion = db.Column(db.Date, nullable=True)
    fecha_fin_ejecucion = db.Column(db.Date, nullable=True)
    fecha_inicio_facturacion = db.Column(db.Date, nullable=True)
    fecha_fin_facturacion = db.Column(db.Date, nullable=True)

    moneda = db.Column(
        db.String(10),
        nullable=False,
        server_default=text("'COP'")
    )

    ingreso_total = db.Column(db.Numeric(14, 2), nullable=True)
    costo_objetivo_total = db.Column(db.Numeric(14, 2), nullable=True)
    gasto_operativo_total = db.Column(db.Numeric(14, 2), nullable=True)
    costo_administrativo_total = db.Column(db.Numeric(14, 2), nullable=True)
    margen_objetivo_pct = db.Column(db.Numeric(8, 2), nullable=True)
    ebitda_objetivo = db.Column(db.Numeric(14, 2), nullable=True)

    estado_financiero = db.Column(
        db.String(30),
        nullable=False,
        server_default=text("'BORRADOR'")
    )

    alerta_umbral_1 = db.Column(db.Numeric(5, 2), nullable=False, server_default=text("70.00"))
    alerta_umbral_2 = db.Column(db.Numeric(5, 2), nullable=False, server_default=text("85.00"))
    alerta_umbral_3 = db.Column(db.Numeric(5, 2), nullable=False, server_default=text("95.00"))

    modulos = relationship(
        "ProyectoModulo",
        back_populates="proyecto",
        cascade="all, delete-orphan",
        lazy="joined"
    )

    fases = relationship(
        "ProyectoFaseProyecto",
        back_populates="proyecto",
        cascade="all, delete-orphan",
        lazy="joined"
    )

    mapeos = relationship(
        "ProyectoMapeo",
        back_populates="proyecto",
        cascade="all, delete-orphan",
        lazy="select"
    )

    presupuestos_mensuales = relationship(
        "ProyectoPresupuestoMensual",
        back_populates="proyecto",
        cascade="all, delete-orphan",
        lazy="select"
    )

    perfiles_plan = relationship(
        "ProyectoPerfilPlan",
        back_populates="proyecto",
        cascade="all, delete-orphan",
        lazy="select"
    )

    costos_adicionales = relationship(
        "ProyectoCostoAdicional",
        back_populates="proyecto",
        cascade="all, delete-orphan",
        lazy="select"
    )

    perfiles = relationship(
        "ProyectoPerfil",
        back_populates="proyecto",
        cascade="all, delete-orphan",
        lazy="joined"
    )

    def __repr__(self):
        return f"<Proyecto id={self.id} codigo={self.codigo!r} nombre={self.nombre!r}>"


class ProyectoModulo(db.Model):
    __tablename__ = "proyecto_modulo"

    id = db.Column(db.Integer, primary_key=True)

    proyecto_id = db.Column(
        db.Integer,
        db.ForeignKey("proyecto.id", ondelete="CASCADE"),
        nullable=False
    )
    modulo_id = db.Column(
        db.Integer,
        db.ForeignKey("modulo.id", ondelete="CASCADE"),
        nullable=False
    )

    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))

    proyecto = relationship("Proyecto", back_populates="modulos")
    modulo = relationship("Modulo", lazy="joined")

    __table_args__ = (
        UniqueConstraint("proyecto_id", "modulo_id", name="uq_proyecto_modulo"),
    )

    def __repr__(self):
        return f"<ProyectoModulo proyecto_id={self.proyecto_id} modulo_id={self.modulo_id} activo={self.activo}>"


class ProyectoFaseProyecto(db.Model):
    __tablename__ = "proyecto_fase_proyecto"

    id = db.Column(db.BigInteger, primary_key=True)

    proyecto_id = db.Column(
        db.Integer,
        db.ForeignKey("proyecto.id", ondelete="CASCADE"),
        nullable=False
    )
    fase_id = db.Column(
        db.Integer,
        db.ForeignKey("proyecto_fase.id", ondelete="CASCADE"),
        nullable=False
    )

    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))
    orden = db.Column(db.Integer, nullable=True)

    proyecto = relationship("Proyecto", back_populates="fases")
    fase = relationship("ProyectoFase", lazy="joined")

    __table_args__ = (
        UniqueConstraint("proyecto_id", "fase_id", name="uq_proyecto_fase_proyecto"),
    )

    def __repr__(self):
        return f"<ProyectoFaseProyecto proyecto_id={self.proyecto_id} fase_id={self.fase_id}>"


class ProyectoMapeo(db.Model):
    __tablename__ = "proyecto_mapeos"

    id = db.Column(BIGINT(unsigned=True), primary_key=True, autoincrement=True)

    proyecto_id = db.Column(
        db.Integer,
        db.ForeignKey("proyecto.id", ondelete="CASCADE"),
        nullable=False
    )

    valor_origen = db.Column(db.String(255), nullable=False)

    tipo_match = db.Column(
        db.Enum("EXACT", "CONTAINS", "REGEX", name="tipo_match_enum"),
        nullable=False,
        server_default=text("'EXACT'")
    )

    activo = db.Column(
        db.Boolean,
        nullable=False,
        server_default=text("1")
    )

    created_at = db.Column(
        db.DateTime,
        nullable=True,
        server_default=text("current_timestamp()")
    )

    updated_at = db.Column(
        db.DateTime,
        nullable=True,
        server_default=text("current_timestamp()"),
        server_onupdate=text("current_timestamp()")
    )

    proyecto = relationship("Proyecto", back_populates="mapeos", lazy="joined")

    __table_args__ = (
        UniqueConstraint("proyecto_id", "valor_origen", name="uq_pm"),
    )

    def __repr__(self):
        return (
            f"<ProyectoMapeo id={self.id} proyecto_id={self.proyecto_id} "
            f"valor_origen={self.valor_origen!r} tipo_match={self.tipo_match!r} activo={self.activo}>"
        )
    
class ProyectoPerfilCatalogo(db.Model):
    __tablename__ = "proyecto_perfil_catalogo"

    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(50), nullable=False, unique=True)
    nombre = db.Column(db.String(150), nullable=False, unique=True)
    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))
    orden = db.Column(db.Integer, nullable=False, server_default=text("0"))

    def to_dict(self):
        return {
            "id": self.id,
            "codigo": self.codigo,
            "nombre": self.nombre,
            "activo": bool(self.activo),
            "orden": int(self.orden or 0),
        }


class ProyectoPresupuestoMensual(db.Model):
    __tablename__ = "proyecto_presupuesto_mensual"

    id = db.Column(db.Integer, primary_key=True)

    proyecto_id = db.Column(
        db.Integer,
        db.ForeignKey("proyecto.id", ondelete="CASCADE"),
        nullable=False
    )

    anio = db.Column(db.Integer, nullable=False)
    mes = db.Column(db.Integer, nullable=False)

    ingreso_planeado = db.Column(db.Numeric(14, 2), nullable=True)
    costo_planeado = db.Column(db.Numeric(14, 2), nullable=True)
    gasto_operativo_planeado = db.Column(db.Numeric(14, 2), nullable=True)
    costo_administrativo_planeado = db.Column(db.Numeric(14, 2), nullable=True)
    ebitda_planeado = db.Column(db.Numeric(14, 2), nullable=True)
    margen_planeado_pct = db.Column(db.Numeric(8, 2), nullable=True)

    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))
    created_at = db.Column(db.DateTime, nullable=True, server_default=text("current_timestamp()"))
    updated_at = db.Column(
        db.DateTime,
        nullable=True,
        server_default=text("current_timestamp()"),
        server_onupdate=text("current_timestamp()")
    )

    proyecto = relationship("Proyecto", back_populates="presupuestos_mensuales")

    __table_args__ = (
        UniqueConstraint("proyecto_id", "anio", "mes", name="uq_proyecto_presupuesto_mensual"),
    )


class ProyectoPerfilPlan(db.Model):
    __tablename__ = "proyecto_perfil_plan"

    id = db.Column(db.Integer, primary_key=True)

    proyecto_id = db.Column(
        db.Integer,
        db.ForeignKey("proyecto.id", ondelete="CASCADE"),
        nullable=False
    )

    anio = db.Column(db.Integer, nullable=False)
    mes = db.Column(db.Integer, nullable=False)

    perfil_id = db.Column(
        db.Integer,
        db.ForeignKey("perfil.id", ondelete="RESTRICT"),
        nullable=False
    )

    modulo_id = db.Column(
        db.Integer,
        db.ForeignKey("modulo.id", ondelete="RESTRICT"),
        nullable=True  
    )

    consultor_id = db.Column(
        db.Integer,
        db.ForeignKey("consultor.id", ondelete="SET NULL"),
        nullable=True
    )

    horas_estimadas = db.Column(db.Numeric(10, 2), nullable=True)
    fte_estimado = db.Column(db.Numeric(10, 2), nullable=True)
    valor_hora_planeado = db.Column(db.Numeric(14, 2), nullable=True)
    costo_estimado = db.Column(db.Numeric(14, 2), nullable=True)
    ingreso_estimado = db.Column(db.Numeric(14, 2), nullable=True)

    observacion = db.Column(db.Text, nullable=True)
    orden = db.Column(db.Integer, nullable=False, server_default=text("0"))
    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))

    created_at = db.Column(db.DateTime, nullable=True, server_default=text("current_timestamp()"))
    updated_at = db.Column(
        db.DateTime,
        nullable=True,
        server_default=text("current_timestamp()"),
        server_onupdate=text("current_timestamp()")
    )

    proyecto = relationship("Proyecto", back_populates="perfiles_plan")
    perfil = relationship("Perfil", lazy="joined")
    modulo = relationship("Modulo", lazy="joined")
    consultor = relationship("Consultor", lazy="joined")

    __table_args__ = (
        UniqueConstraint(
            "proyecto_id",
            "anio",
            "mes",
            "perfil_id",
            "modulo_id",
            "consultor_id",
            name="uq_proyecto_perfil_plan"
        ),
    )


class ProyectoCostoAdicional(db.Model):
    __tablename__ = "proyecto_costo_adicional"

    id = db.Column(db.Integer, primary_key=True)

    proyecto_id = db.Column(
        db.Integer,
        db.ForeignKey("proyecto.id", ondelete="CASCADE"),
        nullable=False
    )

    anio = db.Column(db.Integer, nullable=False)
    mes = db.Column(db.Integer, nullable=False)

    tipo_costo = db.Column(db.String(30), nullable=False)   # OPERATIVO / ADMINISTRATIVO / OTRO
    categoria = db.Column(db.String(100), nullable=True)
    descripcion = db.Column(db.Text, nullable=True)
    valor = db.Column(db.Numeric(14, 2), nullable=False, default=0)

    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))

    created_at = db.Column(db.DateTime, nullable=True, server_default=text("current_timestamp()"))
    updated_at = db.Column(
        db.DateTime,
        nullable=True,
        server_default=text("current_timestamp()"),
        server_onupdate=text("current_timestamp()")
    )

    proyecto = relationship("Proyecto", back_populates="costos_adicionales")

##Perfiles 

class Perfil(db.Model):
    __tablename__ = "perfil"

    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(50), nullable=False, unique=True)
    nombre = db.Column(db.String(150), nullable=False, unique=True)
    descripcion = db.Column(db.Text, nullable=True)
    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))
    orden = db.Column(db.Integer, nullable=False, server_default=text("0"))

    created_at = db.Column(db.DateTime, nullable=True, server_default=text("current_timestamp()"))
    updated_at = db.Column(
        db.DateTime,
        nullable=True,
        server_default=text("current_timestamp()"),
        server_onupdate=text("current_timestamp()")
    )

    modulos = relationship(
        "ModuloPerfil",
        back_populates="perfil",
        cascade="all, delete-orphan",
        lazy="select"
    )

    consultores = relationship(
        "ConsultorPerfil",
        back_populates="perfil",
        cascade="all, delete-orphan",
        lazy="select"
    )

    def __repr__(self):
        return f"<Perfil id={self.id} codigo={self.codigo!r} nombre={self.nombre!r}>"


class ModuloPerfil(db.Model):
    __tablename__ = "modulo_perfil"

    id = db.Column(db.Integer, primary_key=True)

    modulo_id = db.Column(
        db.Integer,
        db.ForeignKey("modulo.id", ondelete="CASCADE"),
        nullable=False
    )

    perfil_id = db.Column(
        db.Integer,
        db.ForeignKey("perfil.id", ondelete="CASCADE"),
        nullable=False
    )

    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))

    created_at = db.Column(db.DateTime, nullable=True, server_default=text("current_timestamp()"))
    updated_at = db.Column(
        db.DateTime,
        nullable=True,
        server_default=text("current_timestamp()"),
        server_onupdate=text("current_timestamp()")
    )

    modulo = relationship("Modulo", back_populates="perfiles", lazy="joined")
    perfil = relationship("Perfil", back_populates="modulos", lazy="joined")

    __table_args__ = (
        db.UniqueConstraint("modulo_id", "perfil_id", name="uq_modulo_perfil"),
    )

    def __repr__(self):
        return f"<ModuloPerfil modulo_id={self.modulo_id} perfil_id={self.perfil_id}>"
    
class ConsultorPerfil(db.Model):
    __tablename__ = "consultor_perfil"

    id = db.Column(db.Integer, primary_key=True)

    consultor_id = db.Column(
        db.Integer,
        db.ForeignKey("consultor.id", ondelete="CASCADE"),
        nullable=False
    )

    perfil_id = db.Column(
        db.Integer,
        db.ForeignKey("perfil.id", ondelete="CASCADE"),
        nullable=False
    )

    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))
    fecha_inicio = db.Column(db.Date, nullable=True)
    fecha_fin = db.Column(db.Date, nullable=True)

    created_at = db.Column(db.DateTime, nullable=True, server_default=text("current_timestamp()"))
    updated_at = db.Column(
        db.DateTime,
        nullable=True,
        server_default=text("current_timestamp()"),
        server_onupdate=text("current_timestamp()")
    )

    consultor = relationship("Consultor", back_populates="perfiles", lazy="joined")
    perfil = relationship("Perfil", back_populates="consultores", lazy="joined")

    __table_args__ = (
        db.UniqueConstraint("consultor_id", "perfil_id", name="uq_consultor_perfil"),
    )

    def __repr__(self):
        return f"<ConsultorPerfil consultor_id={self.consultor_id} perfil_id={self.perfil_id}>"
    
class ProyectoPerfil(db.Model):
    __tablename__ = "proyecto_perfil"

    id = db.Column(db.Integer, primary_key=True)

    proyecto_id = db.Column(
        db.Integer,
        db.ForeignKey("proyecto.id", ondelete="CASCADE"),
        nullable=False
    )

    perfil_id = db.Column(
        db.Integer,
        db.ForeignKey("perfil.id", ondelete="CASCADE"),
        nullable=False
    )

    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))

    created_at = db.Column(
        db.DateTime,
        nullable=True,
        server_default=text("current_timestamp()")
    )

    updated_at = db.Column(
        db.DateTime,
        nullable=True,
        server_default=text("current_timestamp()"),
        server_onupdate=text("current_timestamp()")
    )

    proyecto = relationship("Proyecto", back_populates="perfiles")
    perfil = relationship("Perfil", lazy="joined")

    __table_args__ = (
        db.UniqueConstraint("proyecto_id", "perfil_id", name="uq_proyecto_perfil"),
    )

    def __repr__(self):
        return f"<ProyectoPerfil proyecto_id={self.proyecto_id} perfil_id={self.perfil_id}>"

class ProyectoPerfilConsultor(db.Model):
    __tablename__ = "proyecto_perfil_consultor"

    id = db.Column(db.Integer, primary_key=True)

    proyecto_id = db.Column(
        db.Integer,
        db.ForeignKey("proyecto.id"),
        nullable=False,
        index=True
    )

    perfil_id = db.Column(
        db.Integer,
        db.ForeignKey("perfil.id"),
        nullable=False,
        index=True
    )

    consultor_id = db.Column(
        db.Integer,
        db.ForeignKey("consultor.id"),
        nullable=False,
        index=True
    )

    activo = db.Column(db.Boolean, default=True)

    proyecto = db.relationship("Proyecto", backref="perfil_consultores")
    perfil = db.relationship("Perfil")
    consultor = db.relationship("Consultor")

    __table_args__ = (
        db.UniqueConstraint(
            "proyecto_id",
            "perfil_id",
            "consultor_id",
            name="uq_proyecto_perfil_consultor"
        ),
    )

from sqlalchemy.dialects.mysql import LONGTEXT

class BaseRegistroInfoCoeSapFuncional(db.Model):
    __tablename__ = "base_registro_info_coe_sap_funcional"

    id = db.Column(db.Integer, primary_key=True)

    # Campos de la plantilla: mismo orden que la vista y el archivo de carga.
    id_solicitud = db.Column(db.String(100))
    numero = db.Column(db.String(80), nullable=False, index=True)
    compania = db.Column(db.String(255))
    titulo = db.Column(db.Text)
    nombre_completo_contacto = db.Column(db.String(200))
    asignado_a = db.Column(db.String(200))
    fecha_vencimiento = db.Column(db.DateTime)
    estado = db.Column(db.String(100))
    fecha_entrega = db.Column(db.DateTime)
    sitio = db.Column(db.String(255))
    prioridad = db.Column(db.String(100))
    grupo = db.Column(db.String(255))
    catalogo_servicios = db.Column(db.String(255))
    sociedad = db.Column(db.String(255))
    categoria_servicio = db.Column(db.String(255))
    categoria = db.Column(db.String(255))
    subcategoria = db.Column(db.String(255))
    articulo = db.Column(db.String(255))
    impacto = db.Column(db.String(100))
    urgencia = db.Column(db.String(100))
    nivel = db.Column(db.String(100))
    tipo_solicitud = db.Column(db.String(100))
    estado_aprobacion = db.Column(db.String(100))
    fecha_cierre = db.Column(db.DateTime)
    creado_por = db.Column(db.String(200))
    ultima_actualizacion_observacion = db.Column(LONGTEXT)
    vencido = db.Column(db.Boolean)
    usuario_solicitante = db.Column(db.String(200))
    en_nombre_de = db.Column(db.String(200))
    respuesta_antes_de = db.Column(db.DateTime)
    fecha_resolucion = db.Column(db.DateTime)
    modo = db.Column(db.String(100))
    nombre_plantilla = db.Column(db.String(255))
    departamento = db.Column(db.String(255))
    coste_total = db.Column(db.String(100))
    numero_orden = db.Column(LONGTEXT)
    referencia_orden = db.Column(LONGTEXT)
    descripcion_orden = db.Column(LONGTEXT)
    transportar_a = db.Column(db.String(255))
    liberadores = db.Column(LONGTEXT)
    tiquete_proveedor_externo = db.Column(db.String(255))
    hora_inicio_programada = db.Column(db.DateTime)
    hora_fin_programada = db.Column(db.DateTime)
    correo_aprobacion = db.Column(LONGTEXT)
    numero_error_sap = db.Column(db.String(255))
    datos_transporte = db.Column(LONGTEXT)
    fecha_respuesta = db.Column(db.DateTime)
    tiempo_asignado = db.Column(db.String(100))
    tiene_solicitudes_vinculadas = db.Column(db.Boolean)
    es_solicitud_servicio = db.Column(db.Boolean)
    incumplimiento_sla = db.Column(db.Boolean)

    # Compatibilidad con los reportes e importaciones anteriores.
    id_interaccion = db.Column(db.String(100))
    alerta = db.Column(db.Boolean)
    estado_alerta_ans = db.Column(db.String(100))
    accion_actualizacion = db.Column(LONGTEXT)
    canal_resolucion = db.Column(db.String(200))
    clr_txt_servicio = db.Column(db.String(255))
    clr_txt_client_type = db.Column(db.String(255))
    origen_cargue = db.Column(db.String(30), nullable=False, server_default=text("'PRINCIPAL'"))
    fecha_cargue = db.Column(db.DateTime, default=datetime.utcnow)
    usuario_cargue = db.Column(db.String(100))


class CoeSapFuncionalCalificacion(db.Model):
    __tablename__ = "coe_sap_funcional_calificacion"

    id = db.Column(db.Integer, primary_key=True)

    # Relación con base principal
    base_registro_id = db.Column(
        db.Integer,
        db.ForeignKey("base_registro_info_coe_sap_funcional.id", ondelete="SET NULL"),
        nullable=True,
        index=True
    )

    # Columnas según Excel
    # ID vacío cuando solo existe RF; el RF se guarda en caso_sm.
    numero = db.Column(db.String(80), nullable=True, unique=True, index=True)  # ID
    sistema = db.Column(db.String(20))
    caso_sm = db.Column(db.String(100))

    documentacion = db.Column(db.String(255))
    caso_transporte = db.Column(db.String(255))
    control_horas = db.Column(db.String(255))
    error_sap = db.Column(db.String(255))
    nota_oss_sap = db.Column(db.String(255))

    tipo_contrato = db.Column(db.String(150))
    sociedad = db.Column(db.String(255))
    asunto = db.Column(LONGTEXT)
    observaciones = db.Column(LONGTEXT)
    nombre_solicitante = db.Column(db.String(255))

    impacto = db.Column(db.String(100))
    urgencia = db.Column(db.String(100))
    prioridad = db.Column(db.String(100))

    tipo_solicitud = db.Column(db.String(150))
    modulo = db.Column(db.String(150))
    categoria = db.Column(db.String(255))
    subcategoria = db.Column(db.String(255))
    articulo = db.Column(db.String(255))

    estado = db.Column(db.String(100))
    estado_herramienta_gestion = db.Column(db.String(150))
    responsable_estado = db.Column(db.String(150))
    estado_consolidado = db.Column(db.String(150))

    asignado_a = db.Column(db.String(255))
    apoyo_1 = db.Column(db.String(255))
    apoyo_2 = db.Column(db.String(255))
    apoyo_3 = db.Column(db.String(255))

    requiere_abap = db.Column(db.String(20))
    asignacion_abap = db.Column(db.String(255))

    fecha_asignacion = db.Column(db.DateTime)
    dia_creacion = db.Column(db.Integer)
    mes_creacion = db.Column(db.Integer)
    anio_creacion = db.Column(db.Integer)

    hora_ultima_actualizacion = db.Column(db.DateTime)
    fecha_respuesta = db.Column(db.DateTime)
    fecha_resolucion = db.Column(db.DateTime)
    fecha_finalizacion_cierre = db.Column(db.DateTime)

    dia_cierre = db.Column(db.Integer)
    mes_cierre = db.Column(db.Integer)
    anio_cierre = db.Column(db.Integer)

    tiempo_respuesta = db.Column(db.Numeric(20, 6))
    tiempo_resolucion = db.Column(db.Numeric(12, 2))
    tiempo_finalizacion_cierre = db.Column(db.Numeric(20, 6))

    fecha_compromiso = db.Column(db.DateTime)
    lider_claro = db.Column(db.String(255))
    tipo_ingreso = db.Column(db.String(150))

    fecha_inicio_laboracion_estimacion = db.Column(db.DateTime, nullable=True)
    fecha_estimacion = db.Column(db.DateTime)
    dias_entrega_estimacion = db.Column(db.Integer)
    mes_estimacion = db.Column(db.Integer)
    anio_estimacion = db.Column(db.Integer)

    fecha_aprobacion_estimacion = db.Column(db.DateTime)
    mes_aprobado_estimacion = db.Column(db.Integer)
    anio_aprobado_estimacion = db.Column(db.Integer)
    estado_estimacion = db.Column(db.String(150))

    # Horas estimadas funcionales
    horas_estimadas_fi = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_mm = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_sd = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_co = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_ps = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_slcm = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_crm = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_crm2 = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_pca = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_fm = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_pp = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_pm = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_hcm = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_ssff = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_fiori = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_wf = db.Column(db.Numeric(20, 6), default=0)

    horas_estimadas_abap = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_basis = db.Column(db.Numeric(20, 6), default=0)
    horas_estimadas_pmo = db.Column(db.Numeric(20, 6), default=0)

    total_horas_funcionales = db.Column(db.Numeric(20, 6), default=0)
    total_horas_estimadas = db.Column(db.Numeric(20, 6), default=0)
    total_horas_estimadas2 = db.Column(db.Numeric(20, 6), default=0)

    # Horas ejecutadas
    horas_ejecutadas_fi = db.Column(db.Numeric(20, 6), default=0)
    horas_ejecutadas_mm = db.Column(db.Numeric(20, 6), default=0)
    horas_ejecutadas_sd = db.Column(db.Numeric(20, 6), default=0)
    horas_ejecutadas_co = db.Column(db.Numeric(20, 6), default=0)
    horas_ejecutadas_ps = db.Column(db.Numeric(20, 6), default=0)
    horas_ejecutadas_pca = db.Column(db.Numeric(20, 6), default=0)
    horas_ejecutadas_fm = db.Column(db.Numeric(20, 6), default=0)
    horas_ejecutadas_hcm = db.Column(db.Numeric(20, 6), default=0)
    horas_ejecutadas_ssff = db.Column(db.Numeric(20, 6), default=0)
    horas_ejecutadas_fiori = db.Column(db.Numeric(20, 6), default=0)
    horas_ejecutadas_wf = db.Column(db.Numeric(20, 6), default=0)
    horas_ejecutadas_abap = db.Column(db.Numeric(20, 6), default=0)
    horas_ejecutadas_basis = db.Column(db.Numeric(20, 6), default=0)

    horas_garantia = db.Column(db.Numeric(20, 6), default=0)
    horas_proyecto_abap = db.Column(db.Numeric(20, 6), default=0)

    creado_por = db.Column(db.String(100))
    actualizado_por = db.Column(db.String(100))

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    doc_1 = db.Column(db.String(255))
    manejo = db.Column(db.String(255))
    tiquete_proveedor_externo = db.Column(db.String(255))

    fecha_asignacion_sistema_gestion = db.Column(db.DateTime)
    dif_fecha_asignacion = db.Column(db.Numeric(12, 2))
    validar_fecha_asignacion = db.Column(db.String(50))

    hora_ultima_actualizacion_sistema_gestion = db.Column(db.DateTime)
    validar_fecha_actualizacion = db.Column(db.String(50))

    fecha_resolucion_sistema_gestion = db.Column(db.DateTime)
    dif_fecha_resolucion = db.Column(db.Numeric(12, 2))
    validar_fecha_resolucion = db.Column(db.String(50))

    fecha_finalizacion_cierre_sistema_gestion = db.Column(db.DateTime)
    dif_fecha_cierre = db.Column(db.Numeric(12, 2))
    validar_fecha_cierre = db.Column(db.String(50))

    estado_facturacion_ot = db.Column(db.String(150))
    nro_ot = db.Column(db.String(100))
    valor_ot = db.Column(db.Numeric(20, 6))
    horas_oferta = db.Column(db.Numeric(20, 6))

    fecha_reasignacion_claro = db.Column(db.DateTime)
    fecha_1_reasignacion_claro = db.Column(db.DateTime)
    fecha_2_reasignacion_claro = db.Column(db.DateTime)
    fecha_3_reasignacion_claro = db.Column(db.DateTime)
    fecha_4_reasignacion_claro = db.Column(db.DateTime)
    fecha_5_reasignacion_claro = db.Column(db.DateTime)
    fecha_6_reasignacion_claro = db.Column(db.DateTime)
    fecha_7_reasignacion_claro = db.Column(db.DateTime)
    fecha_8_reasignacion_claro = db.Column(db.DateTime)
    fecha_9_reasignacion_claro = db.Column(db.DateTime)
    fecha_10_reasignacion_claro = db.Column(db.DateTime)

    validar_subcategoria = db.Column(db.String(50))
    validar_articulo = db.Column(db.String(50))

    solo_excel = db.Column(db.Boolean, default=False)
    cruce_sm = db.Column(db.Boolean, default=False)
    cruce_itop = db.Column(db.Boolean, default=False)

    campos_editados_manual_json = db.Column(LONGTEXT)
    origen_datos_json = db.Column(LONGTEXT)

    cliente_id = db.Column(db.Integer, db.ForeignKey("clientes.id", ondelete="SET NULL"), nullable=True, index=True)
    cliente_asociado_nombre = db.Column(db.String(255))
    validar_cliente = db.Column(db.String(50), index=True)

    estado_catalogo_id = db.Column(db.Integer, nullable=True, index=True)
    estado_principal = db.Column(db.String(150), index=True)
    subestado_catalogo_id = db.Column(db.Integer, nullable=True, index=True)
    subestado = db.Column(db.String(150), index=True)
    validar_estado_control = db.Column(db.String(50), index=True)

    # Columnas y trazabilidad del formato BASES_COMPLETAS (107 columnas).
    caso_tarea = db.Column(LONGTEXT, nullable=True)
    manejo_facturacion = db.Column(LONGTEXT, nullable=True)
    tipificacion = db.Column(LONGTEXT, nullable=True)
    transaccion = db.Column(LONGTEXT, nullable=True)
    sociedad_csit = db.Column(LONGTEXT, nullable=True)
    conteos_casos = db.Column(LONGTEXT, nullable=True)
    vencido = db.Column(LONGTEXT, nullable=True)
    observaciones_vencimiento = db.Column(LONGTEXT, nullable=True)
    vencimiento_antes_de = db.Column(db.DateTime, nullable=True)
    dia_estimacion = db.Column(db.Integer, nullable=True)
    dia_aprobacion = db.Column(db.Integer, nullable=True)
    observacion_aprobacion = db.Column(LONGTEXT, nullable=True)
    excel_incidencias_json = db.Column(LONGTEXT, nullable=True)
    excel_filas_json = db.Column(LONGTEXT, nullable=True)


class CoeSapFuncionalCalificacionHora(db.Model):
    __tablename__ = "coe_sap_funcional_calificacion_horas"

    id = db.Column(db.Integer, primary_key=True)

    calificacion_id = db.Column(
        db.Integer,
        db.ForeignKey("coe_sap_funcional_calificacion.id"),
        nullable=False,
        index=True
    )

    # Puede estar vacío; la relación obligatoria se mantiene por calificacion_id.
    numero = db.Column(db.String(80), nullable=True, index=True)

    tipo = db.Column(db.String(50), nullable=False)
    modulo = db.Column(db.String(50), nullable=False)

    horas = db.Column(db.Numeric(20, 6), nullable=False, default=0)
    observacion = db.Column(db.Text)

    # Fecha funcional del movimiento. Permite que un mismo caso tenga
    # estimaciones aprobadas en periodos diferentes sin duplicar el caso.
    fecha_aprobacion = db.Column(db.DateTime, nullable=True, index=True)

    origen = db.Column(db.String(50), default="MANUAL")
    excel_fila = db.Column(db.Integer)

    usuario_registro = db.Column(db.String(100))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class CoeSapFuncionalImportacion(db.Model):
    __tablename__ = "coe_sap_funcional_importaciones"

    id = db.Column(db.Integer, primary_key=True)

    tipo = db.Column(db.String(50), nullable=False, index=True)
    # BASE_COE / CALIFICACION / SM / ITOP / LISTAS

    archivo_nombre = db.Column(db.String(255))
    filas = db.Column(db.Integer, default=0)
    insertados = db.Column(db.Integer, default=0)
    actualizados = db.Column(db.Integer, default=0)
    errores = db.Column(db.Integer, default=0)

    usuario = db.Column(db.String(100))
    detalle_json = db.Column(LONGTEXT)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class CoeSapFuncionalFuenteGestion(db.Model):
    __tablename__ = "coe_sap_funcional_fuente_gestion"

    id = db.Column(db.Integer, primary_key=True)

    fuente = db.Column(db.String(30), nullable=False, index=True)
    # SM / ITOP

    numero = db.Column(db.String(80), nullable=False, index=True)

    caso_sm = db.Column(db.String(100))
    id_interaccion = db.Column(db.String(100))

    sociedad = db.Column(db.String(255))
    asunto = db.Column(db.Text)
    observaciones = db.Column(db.Text)
    nombre_solicitante = db.Column(db.String(255))

    impacto = db.Column(db.String(100))
    urgencia = db.Column(db.String(100))
    prioridad = db.Column(db.String(100))

    tipo_solicitud = db.Column(db.String(150))
    modulo = db.Column(db.String(150))
    categoria = db.Column(db.String(255))
    subcategoria = db.Column(db.String(255))
    articulo = db.Column(db.String(255))

    estado = db.Column(db.String(150))
    estado_herramienta_gestion = db.Column(db.String(150))
    asignado_a = db.Column(db.String(255))

    fecha_asignacion = db.Column(db.DateTime)
    hora_ultima_actualizacion = db.Column(db.DateTime)
    fecha_resolucion = db.Column(db.DateTime)
    fecha_finalizacion_cierre = db.Column(db.DateTime)

    raw_json = db.Column(LONGTEXT)

    importacion_id = db.Column(
        db.Integer,
        db.ForeignKey("coe_sap_funcional_importaciones.id"),
        nullable=True,
        index=True
    )

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        db.UniqueConstraint("fuente", "numero", name="uq_fuente_gestion_fuente_numero"),
    )


class CoeSapFuncionalCatalogo(db.Model):
    __tablename__ = "coe_sap_funcional_catalogos"

    id = db.Column(db.Integer, primary_key=True)

    tipo = db.Column(db.String(100), nullable=False, index=True)
    valor = db.Column(db.String(255), nullable=False)
    valor_normalizado = db.Column(db.String(255), nullable=False, index=True)

    extra_1 = db.Column(db.String(255))
    extra_2 = db.Column(db.String(255))
    extra_3 = db.Column(db.String(255))

    activo = db.Column(db.Boolean, default=True)
    orden = db.Column(db.Integer, default=0)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        db.UniqueConstraint("tipo", "valor_normalizado", name="uq_catalogo_tipo_valor"),
    )


class CoeSapFuncionalCategoriaCatalogo(db.Model):
    __tablename__ = "coe_sap_funcional_categorias_catalogo"

    id = db.Column(db.Integer, primary_key=True)

    modulo = db.Column(db.String(150), index=True)
    categoria = db.Column(db.String(255), index=True)
    subcategoria = db.Column(db.String(255), index=True)
    articulo = db.Column(db.String(255), index=True)

    activo = db.Column(db.Boolean, default=True)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    __table_args__ = (
        db.UniqueConstraint(
            "modulo",
            "categoria",
            "subcategoria",
            "articulo",
            name="uq_categoria_catalogo_full"
        ),
    )




# ============================================================
# COE SAP FUNCIONAL - CONTROL MANUAL DE BOLSA POR CLIENTE
# ============================================================

class CoeSapControlBolsaCliente(db.Model):
    __tablename__ = "coe_sap_control_bolsa_cliente"

    id = db.Column(db.Integer, primary_key=True)

    cliente_id = db.Column(
        db.Integer,
        db.ForeignKey("clientes.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    anio = db.Column(db.Integer, nullable=False, index=True)
    saldo_inicial = db.Column(db.Numeric(14, 2), nullable=False, server_default=text("0"))
    activo = db.Column(db.Boolean, nullable=False, server_default=text("1"))

    creado_por = db.Column(db.String(100))
    actualizado_por = db.Column(db.String(100))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    cliente = relationship("Cliente", lazy="joined")
    detalles = relationship(
        "CoeSapControlBolsaClienteDetalle",
        back_populates="control",
        cascade="all, delete-orphan",
        lazy="select",
        order_by="CoeSapControlBolsaClienteDetalle.mes_numero.asc()",
    )

    __table_args__ = (
        UniqueConstraint("cliente_id", "anio", name="uq_coe_bolsa_cliente_anio"),
    )


class CoeSapControlBolsaClienteDetalle(db.Model):
    __tablename__ = "coe_sap_control_bolsa_cliente_detalle"

    id = db.Column(db.Integer, primary_key=True)

    control_id = db.Column(
        db.Integer,
        db.ForeignKey("coe_sap_control_bolsa_cliente.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    mes_numero = db.Column(db.Integer, nullable=False)
    mes_nombre = db.Column(db.String(30), nullable=False)

    valor_mes_contrato = db.Column(db.Numeric(14, 2), nullable=False, server_default=text("0"))
    valor_consumido = db.Column(db.Numeric(14, 2), nullable=False, server_default=text("0"))
    horas_no_facturadas_bolsa = db.Column(db.Numeric(14, 2), nullable=False, server_default=text("0"))
    observacion = db.Column(db.Text)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    control = relationship("CoeSapControlBolsaCliente", back_populates="detalles")

    __table_args__ = (
        UniqueConstraint("control_id", "mes_numero", name="uq_coe_bolsa_detalle_mes"),
    )


class TriaraAsistencia(db.Model):
    __tablename__ = 'triara_asistencia'

    id = db.Column(db.Integer, primary_key=True)
    consultor_id = db.Column(db.Integer, db.ForeignKey('consultor.id', ondelete='RESTRICT'), nullable=False)
    semana_lunes = db.Column(db.Date, nullable=False)
    fecha = db.Column(db.Date, nullable=False, index=True)
    estado = db.Column(db.String(15), nullable=False, server_default=text("'PENDIENTE'"))
    justificacion = db.Column(db.Text, nullable=True)
    asignado_por = db.Column(db.Integer, db.ForeignKey('consultor.id', ondelete='RESTRICT'), nullable=False)
    actualizado_por = db.Column(db.Integer, db.ForeignKey('consultor.id', ondelete='RESTRICT'), nullable=False)
    creado_en = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    actualizado_en = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    confirmado_en = db.Column(db.DateTime, nullable=True)

    __table_args__ = (
        UniqueConstraint('consultor_id', 'semana_lunes', name='uq_triara_consultor_semana'),
    )


class CoeSapFuncionalImportacionLote(db.Model):
    __tablename__ = 'coe_sap_funcional_importacion_lotes'
    id = db.Column(db.Integer, primary_key=True)
    job = db.Column(db.String(32), nullable=False)
    lote = db.Column(db.Integer, nullable=False)
    usuario = db.Column(db.String(100), nullable=False)
    payload_hash = db.Column(db.String(64), nullable=False)
    respuesta_json = db.Column(LONGTEXT, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    __table_args__ = (db.UniqueConstraint('job', 'lote', name='uq_coe107_job_lote'),)


class CoeSapBacklogEvolutivo(db.Model):
    """Datos manuales; estados y observaciones permanecen en Consolidación."""
    __tablename__ = 'coe_sap_backlog_evolutivo'
    id = db.Column(db.Integer, primary_key=True)
    calificacion_id = db.Column(db.Integer, db.ForeignKey('coe_sap_funcional_calificacion.id', ondelete='CASCADE'), nullable=False, unique=True)
    fecha_inicio = db.Column(db.Date, nullable=True)
    fecha_fin = db.Column(db.Date, nullable=True)
    horas_estimadas = db.Column(db.Numeric(10, 2), nullable=True)
    responsable_cliente_id = db.Column(db.Integer, db.ForeignKey('clientes.id', ondelete='SET NULL'), nullable=True, index=True)
    version = db.Column(db.Integer, nullable=False, default=1)
    actualizado_por = db.Column(db.String(100), nullable=True)
    actualizado_en = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
