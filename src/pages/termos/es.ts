import type { DocumentoLegal } from './tipos';

/**
 * Términos de Uso y Política de Privacidad — TRADUCCIÓN al español de pt.ts.
 *
 * ⚠️ A versão que vale é a em português, e o aviso de tradução abaixo diz isso
 * ao leitor (decisão do usuário em 10/12/2026: traduzir com a cláusula de
 * prevalência, em vez de esperar advogado). Mudou pt.ts, muda aqui — o teste
 * de paridade confere que as seções e subseções batem.
 *
 * Registro: "usted", o tratamento usual de documento jurídico na América
 * Latina. Nomes próprios, siglas brasileiras (LGPD, CNPJ, ANPD) e preços em
 * reais ficam como no original: são referências legais do documento.
 */
export const DOCUMENTO_ES: DocumentoLegal = {
  locale: 'es',
  voltar: '← Volver al inicio',
  titulo: 'Términos de Uso y Política de Privacidad',
  empresa: 'LAMJAV TECNOLOGIA E INOVAÇÃO LTDA · CNPJ 62.004.595/0001-00',
  ultimaAtualizacao: 'Última actualización',
  avisoDeTraducao:
    'Esta es una traducción al español de la versión original en portugués. En caso de divergencia entre las versiones, prevalece la versión en portugués.',
  avisoTitulo: 'Lea con atención antes de usar la plataforma',
  avisoTexto:
    'Al acceder o utilizar cualquier recurso de la plataforma smartbetting.app, usted confirma que leyó, entendió y acepta íntegramente todos los términos y condiciones descritos en este documento. Si no está de acuerdo, por favor no utilice la plataforma.',
  rodape: 'Documento elaborado de conformidad con la Ley n.º 13.709/2018 (LGPD) de Brasil. Última actualización',
  secoes: [
    {
      n: '1',
      titulo: 'Información importante sobre SMARTBETTING',
      blocos: [
        { p: 'SMARTBETTING es una plataforma digital de análisis de datos deportivos cuya misión es hacer que las apuestas deportivas sean más inteligentes y accesibles, transformando datos complejos en información clara y útil para la toma de decisiones.' },
        { p: 'Todo lo que SMARTBETTING ofrece se basa en datos reales e históricos, con total transparencia. La plataforma no promete ganancias garantizadas ni indica apuestas específicas: su función es proporcionar análisis objetivos para que el propio usuario tome decisiones más informadas.' },
        { p: 'Los servicios están disponibles en portugués (PT-BR) y español (ES), y están destinados exclusivamente a mayores de 18 años. El acceso se realiza a través del sitio smartbetting.app.' },
        { p: 'Los servicios de SMARTBETTING destinados al mercado internacional se ofrecen exclusivamente a Usuarios ubicados fuera del territorio brasileño, en los países en los que la plataforma esté disponible. El acceso, el registro, la contratación y la utilización de los servicios desde Brasil serán bloqueados o restringidos mediante criterios técnicos de ubicación, en los términos de este documento.' },
        { p: 'SMARTBETTING es una plataforma de análisis estadístico y apoyo informativo y no constituye, en ningún caso, una casa de apuestas, un operador de juegos ni ninguna modalidad de agente intermediario en transacciones de apuestas deportivas. Todos los datos, análisis, proyecciones y recomendaciones que ofrece la plataforma —incluidos los generados por el asistente Betinho— tienen carácter exclusivamente informativo y educativo, y están destinados a apoyar la toma de decisiones autónoma del Usuario. SMARTBETTING no realiza apuestas en nombre del Usuario, no administra recursos financieros de terceros, no garantiza resultados y no tiene ningún vínculo con las plataformas de apuestas que el Usuario eventualmente utilice. La responsabilidad por la decisión de apostar, por la elección de la plataforma de apuestas, por la administración del capital invertido y por las consecuencias financieras derivadas corresponde íntegramente al Usuario, quien declara conocer que el uso de la información proporcionada por SMARTBETTING no elimina los riesgos inherentes a la actividad de apuestas deportivas. El contrato celebrado entre las partes tiene como objeto exclusivo el acceso a datos y herramientas analíticas, y no configura ninguna forma de asesoría financiera, de inversión o de gestión de activos.' },
      ],
    },
    {
      n: '2',
      titulo: 'Productos disponibles',
      blocos: [
        { p: 'SMARTBETTING ofrece tres productos integrados entre sí, con modalidades de acceso gratuito, período de prueba y accesos premium según el plan contratado.' },
        { sub: '2.1 NBA - Plataforma de Análisis — smartbetting.app/home-nba' },
        { p: 'La Plataforma de Análisis es un panel web enfocado actualmente en prop bets de la NBA. Mediante modelos y criterios propios basados en datos históricos, contexto de los partidos e información actualizada sobre jugadores y equipos, la plataforma organiza los análisis de forma rápida y objetiva, sin que el usuario tenga que recopilar y cruzar los datos manualmente.' },
        { p: 'Entre las funcionalidades disponibles se encuentran las oportunidades del día clasificadas por Score, análisis del rendimiento de jugadores frente a las líneas del mercado, filtros por diferentes contextos de juego, historial reciente, tasa de acierto y zonas de lanzamiento. La plataforma también ofrece calendario de partidos, información sobre lesiones e informes relacionados con los partidos y jugadores analizados.' },
        { p: 'La funcionalidad Análisis 360° permite evaluar el impacto de la ausencia o del cambio de estado de determinados jugadores sobre el rendimiento de sus compañeros, identificando variaciones históricas en estadísticas como puntos, asistencias, rebotes y otras métricas disponibles en la plataforma. Las oportunidades derivadas de estos análisis pueden organizarse y compararse según criterios como Score, disparador, estadística y diferencia con respecto a la línea del mercado.' },
        { p: 'Los análisis, Scores, proyecciones y demás indicadores disponibles tienen carácter exclusivamente informativo y se basan en los datos disponibles al momento del análisis; no representan garantía de resultado ni recomendación de apuesta.' },
        { sub: '2.2 Betinho — Asistente de Apuestas con IA — smartbetting.app/betinho' },
        { p: 'Betinho es un asistente inteligente accesible por Telegram que utiliza inteligencia artificial para registrar y organizar automáticamente las apuestas del usuario. El flujo es sencillo: el usuario envía un mensaje de texto o una captura de pantalla de la apuesta por la aplicación de mensajería de su preferencia, y Betinho procesa la información y la sincroniza en el panel.' },
        { p: 'El bot cuenta con reconocimiento óptico de caracteres (OCR) para extraer cuotas, monto apostado y partido directamente de las capturas de pantalla. También entiende mensajes de texto de varias líneas, cuotas y montos, calcula automáticamente cuotas combinadas y permite registrar el resultado de la apuesta —ganada, perdida o cashout— desde el propio chat.' },
        { p: 'Todas las apuestas registradas aparecen en el panel con métricas completas: tasa de acierto, ROI, ganancia total y evolución del bankroll. Betinho admite apuestas de NBA, fútbol (Brasileirão, Serie A y otros) y otros deportes. No requiere instalación adicional y el acceso básico es gratuito.' },
        { sub: '2.3 Fútbol — Plataforma de Análisis — smartbetting.app/futebol' },
        { p: 'La Plataforma de Análisis de Fútbol es un panel web que reúne datos y análisis previos a los partidos de distintos campeonatos. La plataforma organiza los partidos disponibles y presenta lecturas para diferentes mercados, permitiendo al usuario consultar la información utilizada en cada análisis.' },
        { p: 'Entre las funcionalidades disponibles se encuentran oportunidades clasificadas por Score y rango de confianza, probabilidad estimada, cuotas e indicador de valor, además de las premisas estadísticas que sustentan cada lectura. Se analizan mercados como resultado, goles, ambos marcan, hándicap y doble oportunidad. El usuario también puede consultar el calendario de partidos, información de los campeonatos, tablas de posiciones, fechas, goleadores y demás estadísticas disponibles.' },
        { p: 'El Score indica cuánto respaldan los datos analizados un determinado escenario y no representa garantía de acierto. El indicador de valor compara la probabilidad estimada por la plataforma con la cuota disponible en el mercado. Los análisis tienen carácter exclusivamente informativo y no constituyen recomendación de apuesta.' },
        { p: 'La herramienta abarca los campeonatos nacionales e internacionales disponibles en la plataforma, incluidas competiciones brasileñas, sudamericanas y ligas internacionales. La lista de campeonatos, partidos y mercados disponibles puede variar según el calendario deportivo y la disponibilidad de los datos.' },
        { p: 'El usuario podrá probar gratuitamente todas las funcionalidades de la Plataforma de Análisis de Fútbol durante un período de 3 días (prueba gratuita), contado según las condiciones presentadas al momento de la activación. Finalizado el período gratuito, el acceso completo a los análisis de Fútbol quedará sujeto a la contratación de un plan que incluya dicha funcionalidad.' },
      ],
    },
    {
      n: '3',
      titulo: 'Planes y precios',
      blocos: [
        { p: 'SMARTBETTING adopta un modelo de negocio Freemium y ofrece diferentes niveles de acceso a sus herramientas y análisis. Actualmente, los planes se clasifican como Gratuito, Entrada, Esencial y Completo, cada uno con funcionalidades y límites propios.' },
        { p: 'Las funcionalidades disponibles podrán variar según la evolución de los productos, deportes y competiciones admitidos por la plataforma, respetando las condiciones aplicables al plan contratado por el Usuario.' },
        { sub: '3.1 Plan Gratuito - R$ 0' },
        { p: 'El Plan Gratuito permite al Usuario utilizar determinadas funcionalidades de SMARTBETTING sin cobro recurrente. Actualmente incluye:' },
        { itens: ['acceso a 2 picks de NBA por día;', 'uso de Betinho para registrar hasta 3 apuestas por día.'] },
        { p: 'Adicionalmente, los nuevos usuarios elegibles podrán tener acceso completo a las funcionalidades de Fútbol durante un período gratuito de 3 días (prueba gratuita), contado según las condiciones presentadas al momento de la activación.' },
        { p: 'Finalizado el período de prueba, el acceso completo a los análisis de Fútbol quedará sujeto a la contratación de un plan que incluya dicha funcionalidad. El Plan Gratuito no requiere suscripción paga y puede tener limitaciones de uso en comparación con los planes contratados.' },
        { sub: '3.2 Plan Entrada - R$ 14,90 al mes' },
        { p: 'El Plan Entrada está dirigido principalmente a los Usuarios que desean utilizar las funcionalidades de gestión y seguimiento de apuestas a través de Betinho. El plan incluye:' },
        { itens: ['Betinho ilimitado, sin el límite diario de registros del Plan Gratuito;', 'registro y actualización de los resultados de las apuestas;', 'acceso al historial de apuestas y seguimiento de ganancias y rendimiento;', 'resumen periódico del bankroll.'] },
        { p: 'El Plan Entrada no incluye el acceso completo a las herramientas de análisis de Fútbol ni de NBA.' },
        { p: 'Cuando esté disponible para contratación, el Plan Entrada anual tendrá un valor equivalente a R$ 11,90 al mes, con un cobro único de aproximadamente R$ 143,00 al año, correspondiente al descuento presentado en la plataforma al momento de la contratación.' },
        { sub: '3.3 Plan Esencial - R$ 39,90 al mes' },
        { p: 'El Plan Esencial reúne las herramientas de análisis de Fútbol y de gestión de apuestas. Actualmente incluye:' },
        { itens: ['acceso completo a los análisis y oportunidades de Fútbol, incluidos los Scores ofrecidos por la plataforma;', 'Betinho ilimitado;', 'historial y seguimiento del bankroll;', 'resumen periódico del bankroll;', 'soporte prioritario;', 'acceso a 2 picks de NBA por día.'] },
        { p: 'El acceso completo a las herramientas y análisis de NBA no está incluido en este plan.' },
        { p: 'Cuando esté disponible para contratación, el Plan Esencial anual tendrá un valor equivalente a R$ 31,90 al mes, con un cobro único de aproximadamente R$ 383,00 al año.' },
        { sub: '3.4 Plan Completo - R$ 89,90 al mes' },
        { p: 'El Plan Completo reúne las principales herramientas de análisis y gestión que ofrece SMARTBETTING. Además de todas las funcionalidades del Plan Esencial, el Plan Completo incluye:' },
        { itens: ['acceso completo a los análisis de NBA;', 'acceso a los análisis de prop bets;', 'acceso a las funcionalidades de Análisis 360;', 'acceso a los diferentes deportes y competiciones que SMARTBETTING ofrezca dentro de este plan;', 'soporte prioritario.'] },
        { p: 'Cuando esté disponible para contratación, el Plan Completo anual tendrá un valor equivalente a R$ 71,90 al mes, con un cobro único de aproximadamente R$ 863,00 al año.' },
        { sub: '3.5 Suscripciones mensuales y anuales' },
        { p: 'En los planes mensuales, el valor de la suscripción se cobra según el ciclo mensual contratado.' },
        { p: 'En los planes anuales, cuando estén disponibles, el valor mensual que eventualmente se muestre en la plataforma representa solo el valor equivalente por mes con fines comparativos. El cobro se realiza por el valor total correspondiente al período anual al momento de la contratación.' },
        { p: 'Las modalidades anuales podrán habilitarse de forma gradual. Mientras una opción aparezca en la plataforma como “próximamente”, todavía no estará disponible para contratación.' },
        { p: 'Los valores, descuentos y condiciones comerciales vigentes serán los presentados al Usuario al momento de la contratación.' },
        { p: 'Para los Usuarios ubicados fuera de Brasil, los precios, monedas, impuestos y formas de pago podrán variar según el país de residencia o de contratación y se informarán al momento de la contratación. En caso de divergencia entre los valores de referencia presentados en este documento y el checkout, prevalecerán las condiciones comerciales mostradas al Usuario antes de confirmar la compra.' },
        { sub: '3.6 Renovación y cancelación' },
        { p: 'Las suscripciones pagas se renuevan automáticamente según la periodicidad elegida por el Usuario —mensual o anual— hasta que se solicite la cancelación.' },
        { p: 'El Usuario podrá cancelar la renovación de la suscripción mediante las opciones disponibles en su cuenta. Tras la cancelación, el acceso a las funcionalidades contratadas seguirá disponible hasta el final del período ya pagado.' },
        { p: 'El procesamiento de los pagos podrá ser realizado por empresas terceras especializadas en pagos, según los medios que SMARTBETTING ponga a disposición.' },
      ],
    },
    {
      n: '4',
      titulo: 'Disponibilidad de los servicios',
      blocos: [
        { p: 'Los servicios de SMARTBETTING destinados al público internacional podrán ser adquiridos y utilizados exclusivamente por Usuarios ubicados fuera del territorio brasileño, en los países en los que la plataforma esté disponible.' },
        { p: 'El acceso, el registro, la contratación y la utilización de los servicios desde Brasil serán bloqueados o restringidos con base en la dirección IP, la geolocalización y/u otros elementos técnicos de ubicación. SMARTBETTING también podrá restringir la disponibilidad de los servicios en otros países, territorios o regiones por razones legales, regulatorias, comerciales o técnicas.' },
        { p: 'Los análisis deportivos que ofrece SMARTBETTING están vinculados al calendario oficial de las ligas y competiciones cubiertas y permanecen disponibles según la realización de los respectivos campeonatos. Betinho, por su parte, funciona de forma continua, independientemente del calendario deportivo.' },
        { p: 'La lista de jugadores, campeonatos, clubes y ligas disponibles en la plataforma puede modificarse en cualquier momento, a criterio de SMARTBETTING o por decisión de las entidades organizadoras, sin necesidad de aviso previo. En períodos de alto volumen de accesos simultáneos, pueden producirse pequeños retrasos en la actualización de datos y métricas.' },
      ],
    },
    {
      divisor: 'Política de Privacidad',
      n: '5',
      titulo: 'Identificación del responsable del tratamiento',
      blocos: [
        { p: 'SMARTBETTING es operada por LAMJAV TECNOLOGIA E INOVAÇÃO LTDA, inscrita en el CNPJ (registro de empresas de Brasil) con el n.º 62.004.595/0001-00, con sede en la ciudad de Londrina – PR, Brasil. En los términos de la Ley brasileña n.º 13.709/2018 (Ley General de Protección de Datos — LGPD), SMARTBETTING es considerada Responsable (Controladora) de los datos personales de sus usuarios y responde por las decisiones sobre el tratamiento de esa información.' },
        { p: 'Los usuarios son considerados titulares de los datos y consumidores de la plataforma. Las dudas, solicitudes y requerimientos relacionados con datos personales pueden dirigirse al correo electrónico tecnologia@smartbetting.app.' },
      ],
    },
    {
      n: '6',
      titulo: 'Objetivo de esta Política',
      blocos: [
        { p: 'Esta Política de Privacidad tiene como objetivo explicar, de forma clara y transparente, cómo SMARTBETTING recopila, utiliza, almacena, comparte y trata los datos personales de sus usuarios. Fue elaborada de conformidad con la LGPD y se aplica a todo tratamiento de datos personales realizado en Brasil.' },
        { p: 'Al aceptar esta Política —mediante el clic en “Acepto” al momento del registro o de la suscripción—, el usuario autoriza expresamente el tratamiento de sus datos personales para las finalidades aquí descritas.' },
      ],
    },
    {
      n: '7',
      titulo: 'Datos recopilados',
      blocos: [
        { p: 'Para que SMARTBETTING pueda prestar sus servicios de forma adecuada, se recopilan y tratan los siguientes datos personales, siempre con base en la autorización del titular o en otra base legal prevista en la LGPD.' },
        { p: 'Datos proporcionados por el usuario: nombre completo, correo electrónico, teléfono (incluido WhatsApp).' },
        { p: 'Datos recopilados automáticamente: dirección IP, país o región de acceso inferidos a partir de información técnica, registros de fecha y hora de acceso, datos de navegación y uso de la plataforma, información técnica del dispositivo (URL, conexión, proveedor, sistema operativo, modelo), cookies y, si el usuario lo autoriza, datos de geolocalización.' },
        { p: 'Datos de terceros: datos del perfil de redes sociales cuando el usuario inicia sesión por esa vía, y datos compartidos por socios publicitarios.' },
        { p: 'Datos generados por el uso de la plataforma: historial de atención, datos de contratación de productos y servicios, interacciones con SMARTBETTING en redes sociales, datos agrupados y anonimizados con fines estadísticos, y preferencias de uso.' },
      ],
    },
    {
      n: '8',
      titulo: 'Enlaces y contenido de terceros',
      blocos: [
        { p: 'La plataforma puede contener enlaces a sitios, aplicaciones, complementos y anuncios de terceros. Al acceder a esos contenidos, el usuario puede permitir que terceros recopilen o compartan sus datos. SMARTBETTING no controla esos servicios externos y no se responsabiliza por sus prácticas de privacidad. Recomendamos leer las políticas de privacidad de cada servicio externo visitado.' },
      ],
    },
    {
      n: '9',
      titulo: 'Cómo usamos sus datos',
      blocos: [
        { p: 'Los datos personales de los usuarios se utilizan exclusivamente cuando la ley lo autoriza y para las siguientes finalidades: ejecución del contrato de suscripción celebrado; gestión de la relación con el usuario y comunicación sobre cambios en los servicios, funcionalidades o precios; envío de contenido de marketing y promociones, siempre que el usuario haya dado su consentimiento; prestación de soporte al cliente; verificación de la elegibilidad territorial del Usuario; aplicación de restricciones geográficas de acceso; prevención de intentos de eludir dichas restricciones; mantenimiento de registros técnicos relativos al acceso y uso internacional de la plataforma; y cumplimiento de obligaciones legales y regulatorias.' },
      ],
    },
    {
      n: '10',
      titulo: 'Compartición de datos',
      blocos: [
        { p: 'Los datos de los usuarios pueden compartirse con empresas del grupo SMARTBETTING y con terceros socios que prestan servicios necesarios para la operación de la plataforma, previa autorización del usuario. También pueden compartirse con autoridades y organismos reguladores cuando la ley lo exija. Toda compartición respeta los límites y propósitos establecidos por la LGPD.' },
        { p: 'Algunos datos podrán transferirse a servidores ubicados fuera de Brasil, como en los casos de almacenamiento en la nube. En esas situaciones, se adoptan las medidas de seguridad exigidas por la legislación vigente.' },
      ],
    },
    {
      n: '11',
      titulo: 'Conservación y eliminación de los datos',
      blocos: [
        { p: 'Mientras el usuario esté activo en la plataforma, sus datos se mantienen en un entorno seguro y controlado. Incluso después de la cancelación de la cuenta o de la suscripción, SMARTBETTING podrá conservar datos durante el tiempo necesario para cumplir obligaciones legales o regulatorias, atender exigencias de la Receita Federal do Brasil (autoridad tributaria brasileña) y preservar derechos en eventuales procesos judiciales o administrativos.' },
      ],
    },
    {
      n: '12',
      titulo: 'Medidas de seguridad',
      blocos: [
        { p: 'SMARTBETTING adopta estándares de seguridad reconocidos por la industria y puede utilizar tecnologías como computación en la nube y blockchain para almacenar y proteger los datos de los usuarios. Recomendamos que los usuarios nunca compartan su contraseña de acceso, eviten acceder a la plataforma desde redes Wi-Fi públicas o desconocidas y cuiden la seguridad de sus credenciales. El usuario y la contraseña son personales e intransferibles.' },
      ],
    },
    {
      n: '13',
      titulo: 'Sus derechos como titular de datos',
      blocos: [
        { p: 'La LGPD garantiza al usuario un conjunto de derechos que puede ejercer en cualquier momento mediante solicitud a SMARTBETTING. Son ellos: confirmar si sus datos están siendo tratados; acceder a los datos que mantenemos sobre usted; corregir datos incompletos, inexactos o desactualizados; solicitar la anonimización, el bloqueo o la eliminación de datos innecesarios o tratados en desconformidad con la ley; solicitar la portabilidad de los datos a otro proveedor de servicios, cuando lo reglamente la Autoridad Nacional de Protección de Datos de Brasil (ANPD); saber con qué empresas se compartieron sus datos; revocar el consentimiento para el tratamiento de datos específicos; y presentar peticiones ante la ANPD.' },
        { p: 'La revocación del consentimiento puede impedir el uso parcial o total de algunas funcionalidades de la plataforma. Para ejercer cualquiera de estos derechos, comuníquese con nosotros al correo electrónico tecnologia@smartbetting.app. Por motivos de seguridad, podremos solicitar un comprobante de identidad.' },
      ],
    },
    {
      n: '14',
      titulo: 'Consentimiento',
      blocos: [
        { p: 'Algunos datos personales solo se recopilarán con el consentimiento expreso del usuario. Al momento del registro o de la suscripción, los documentos necesarios y esta Política de Privacidad se presentarán para su lectura antes de concluir el proceso. El tratamiento de datos es condición necesaria para que SMARTBETTING pueda prestar sus servicios con calidad.' },
      ],
    },
    {
      n: '15',
      titulo: 'Cambios en esta Política',
      blocos: [
        { p: 'SMARTBETTING puede actualizar esta Política en cualquier momento. Los cambios se comunicarán mediante notificación en la aplicación u otros canales registrados por el usuario. Las nuevas condiciones entran en vigor en cuanto se publican en la plataforma. La continuidad del uso de los servicios después de la actualización implica aceptación tácita. El usuario puede manifestar su desacuerdo en cualquier momento a través de los canales de atención.' },
      ],
    },
    {
      divisor: 'Términos de Uso',
      blocos: [
        { p: 'Estos Términos de Uso rigen las condiciones de utilización de la plataforma SMARTBETTING, también denominada BETINHO, operada por LAMJAV TECNOLOGIA E INOVAÇÃO LTDA, CNPJ 62.004.595/0001-00, con sede en la ciudad de Londrina – PR, Brasil. Al utilizar cualquier servicio de la plataforma, el usuario —en adelante, Usted— acepta íntegramente las reglas que se describen a continuación.' },
      ],
    },
    {
      n: '16',
      titulo: 'Requisitos de uso',
      blocos: [
        { p: 'Para contratar y utilizar los servicios de SMARTBETTING, usted debe tener 18 años o más (o estar debidamente representado conforme a la ley), estar ubicado fuera del territorio brasileño y en un país en el que los servicios estén disponibles, completar el registro con usuario y contraseña personales e intransferibles, llenar correctamente los campos obligatorios —nombre completo, correo electrónico y teléfono—, tener acceso a internet y asumir sus costos y, cuando corresponda a la modalidad contratada, mantener un medio de pago válido y la suscripción al día.' },
        { p: 'Usted es enteramente responsable de la confidencialidad y la seguridad de su cuenta. No comparta sus datos de acceso con terceros ni utilice cuentas ajenas. Ante cualquier sospecha de acceso no autorizado, comuníquese de inmediato con SMARTBETTING. Al contratar a través de terceros autorizados, usted consiente que dichos terceros compartan su información de registro con SMARTBETTING.' },
      ],
    },
    {
      n: '17',
      titulo: 'Aceptación y vigencia',
      blocos: [
        { p: 'Al utilizar los servicios, usted confirma que leyó y acepta esta Política de Privacidad, estos Términos de Uso y el contrato de la suscripción elegida. El uso de los servicios después de cualquier modificación de estos Términos se considerará aceptación de las nuevas condiciones.' },
      ],
    },
    {
      n: '18',
      titulo: 'Funcionamiento de los servicios',
      blocos: [
        { p: 'Los servicios de SMARTBETTING comprenden análisis deportivos, síntesis de noticias y datos sobre equipos, jugadores, entrenadores y campeonatos. Las métricas y parametrizaciones disponibles varían según el plan contratado y las características de cada campeonato o partido. En períodos de alto volumen de accesos simultáneos, pueden producirse pequeños retrasos en la actualización de la información, lo que no constituye una falla del servicio.' },
        { p: 'Si usted se registró a través de redes sociales, autoriza la importación de su foto de perfil para identificarlo en la plataforma. SMARTBETTING se reserva el derecho de eliminar imágenes consideradas inapropiadas según sus políticas.' },
      ],
    },
    {
      n: '19',
      titulo: 'Usos prohibidos',
      blocos: [
        { p: 'Para garantizar un entorno seguro para todos los usuarios, está expresamente prohibido utilizar la plataforma con fines ilegales, fraudulentos o contrarios a la moral; compartir contenido pornográfico, discriminatorio, ofensivo o ilegal; realizar scraping, minería de datos o extracción automatizada; aplicar ingeniería inversa a cualquier software de la plataforma; transmitir virus o códigos maliciosos; utilizar VPN, proxy, herramientas de enmascaramiento de IP, falsificación de geolocalización o cualquier otro mecanismo destinado a eludir las restricciones territoriales impuestas por SMARTBETTING; copiar o redistribuir contenido sin autorización; y sobrecargar o comprometer los servidores de SMARTBETTING.' },
        { p: 'La detección de un intento de eludir las restricciones territoriales podrá resultar en el bloqueo o el cierre de la cuenta, sin perjuicio de las demás medidas previstas en estos Términos.' },
      ],
    },
    {
      n: '20',
      titulo: 'Propiedad intelectual y licencia',
      blocos: [
        { p: 'Todo el contenido de la plataforma —textos, análisis, imágenes, gráficos, software, marcas y logotipos— es propiedad de SMARTBETTING o está licenciado a ella, y está protegido por la legislación de derechos de autor y de propiedad intelectual.' },
        { p: 'SMARTBETTING otorga al usuario una licencia de uso personal, no exclusiva, intransferible y limitada, únicamente para uso privado y no comercial. Esta licencia no transfiere ninguna propiedad ni titularidad sobre la plataforma.' },
        { p: 'Al utilizar los servicios, el usuario cede a SMARTBETTING, de forma gratuita y universal, los derechos patrimoniales sobre el material creado por él a partir de la plataforma, incluida la posibilidad de uso en promoción, distribución, transmisión y comercialización en cualquier medio. Las violaciones de estos derechos podrán resultar en el bloqueo inmediato del acceso y en las medidas legales correspondientes.' },
      ],
    },
    {
      n: '21',
      titulo: 'Limitación de responsabilidad',
      blocos: [
        { p: 'Los servicios se ofrecen en el estado en que se encuentran. SMARTBETTING no garantiza que la plataforma estará siempre libre de errores, interrupciones o imprecisiones. No nos responsabilizamos por interrupciones causadas por mantenimiento, fallas de operadores de telecomunicaciones, ataques de terceros o casos de fuerza mayor, ni por la calidad de la conexión a internet del usuario, por contenido de terceros anunciado en la plataforma, ni por eventuales pérdidas financieras derivadas de apuestas realizadas con base en la información proporcionada.' },
      ],
    },
    {
      n: '22',
      titulo: 'Indemnización',
      blocos: [
        { p: 'El usuario acepta indemnizar a SMARTBETTING por cualquier perjuicio, costo y honorarios de abogados derivados de violaciones a estos Términos, a la Política de Privacidad o al contrato de suscripción, ya sean cometidas por el propio usuario o por cualquier persona que utilice su cuenta.' },
      ],
    },
    {
      n: '23',
      titulo: 'Notificaciones',
      blocos: [
        { p: 'SMARTBETTING se comunicará con el usuario a través del correo electrónico registrado o de los canales en línea de la plataforma. Los cambios que impliquen un costo económico se comunicarán con 30 días de anticipación; los demás, con 7 días.' },
      ],
    },
    {
      n: '24',
      titulo: 'Cambios en los servicios y en estos Términos',
      blocos: [
        { p: 'SMARTBETTING puede, en cualquier momento, modificar características, funcionalidades, atletas y campeonatos disponibles en la plataforma, sin aviso previo. Estos Términos también pueden modificarse periódicamente, siempre con comunicación al usuario. Si el usuario no está de acuerdo con alguna modificación, podrá cancelar la suscripción. SMARTBETTING también puede ceder o transferir estos Términos a terceros, incluso en operaciones de fusión o venta de activos, sin notificación previa.' },
      ],
    },
    {
      n: '25',
      titulo: 'Disposiciones generales',
      blocos: [
        { p: 'SMARTBETTING no acepta materiales ni ideas enviados sin solicitud previa y no se responsabiliza por eventuales similitudes con ellos. Si cualquier cláusula de estos Términos se considera inválida, el resto permanece en pleno vigor. No aplicar una cláusula en un caso específico no representa renuncia al derecho correspondiente. Al aceptar estos Términos, el usuario autoriza la recepción de mensajes de marketing de SMARTBETTING y de sus socios.' },
        { p: 'Estos Términos se rigen por la legislación brasileña.' },
      ],
    },
  ],
};
