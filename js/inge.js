// "Inge Virtual": asistente de preguntas del portal. No usa inteligencia artificial ni envía
// nada fuera de la página: entiende preguntas por palabras clave y responde con los datos
// publicados (comité APS, simulador, agronomía, presupuesto 2027, estructura) y con un
// glosario de labores agrícolas, mecanización, drenajes y obras civiles.

const IV = (() => {
  const n = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ\- ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const tiene = (t, ...pal) => pal.some(p => new RegExp('(^|\\W)' + p, 'i').test(t));
  const ha = v => f2(v) + ' ha';
  const lista = a => a.length ? '<ul>' + a.map(x => `<li>${x}</li>`).join('') + '</ul>' : '';
  const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1).toLowerCase();

  // ── Glosario: labores, mecanización, drenajes y obras civiles ──
  const GLOSARIO = [
    {k:['despaje','despajar','despaje de socas'], t:'Despaje', d:'Labor del levante de la soca, apenas se cosecha: retirar el residuo de cosecha (paja, hojas y cogollos) de encima de la cepa para que los rebrotes salgan sin obstáculo y el sol y el agua lleguen a la soca. Se hace en los primeros días después del corte (en el control de labores: 0–10 días).'},
    {k:['reencalle','encalle','encallar','reencallar'], t:'Reencalle', d:'Acomodar el residuo de la cosecha en calles (hileras entre surcos, por ejemplo cada 2 o 3 surcos) para dejar libres los surcos de la cepa, facilitar la roturación, el riego y la fertilización. Va después del despaje (en el control de labores: 5–15 días después del corte).'},
    {k:['roturacion','roturar','escarificar','cultivo de socas'], t:'Roturación de socas', d:'Labor que afloja el suelo compactado por la cosecha (tractores y vagones) en las calles de la soca, con escarificador o subsolador superficial, para que entren el aire y el agua y las raíces crezcan. Se programa unas 2 a 4 semanas después del corte (control de labores: 15–30 días).'},
    {k:['fertilizacion','fertilizar','abonar','abonamiento'], t:'Fertilización de socas', d:'Aplicación de los nutrientes (nitrógeno, potasio y otros según el análisis de suelo) a la soca en rebrote, de preferencia incorporados al suelo junto a la cepa. Se programa después de la roturación, unas 4 a 6 semanas después del corte (control de labores: 25–45 días).'},
    {k:['descepada','descepar'], t:'Descepada', d:'Labor que arranca y destruye la cepa (raíces y tocones) del cultivo anterior para renovar la suerte. Se hace con rastras pesadas o descepadoras; se cobra por pase/ha (1, 2 o 3 pases según qué tan dura esté la cepa).'},
    {k:['subsuelo','subsolado','subsolador','subsolar'], t:'Subsuelo', d:'Rompe las capas compactadas del suelo a 50–60 cm de profundidad con brazos (sencillo, parabólico, triple, cenitandem, topo). Mejora la infiltración, el drenaje interno y el enraizamiento. Se cobra por pase/ha y la separación entre brazos (1x1, 2x1, 4x1) define cuánto se trabaja.'},
    {k:['rastra','rastrillo','rastrillada','pulida','pulir'], t:'Rastra y pulida', d:'La rastra (arada de discos de 36") voltea y desmenuza los terrones después del subsuelo. La pulida o rastrillada (discos de 26") deja la cama fina y pareja para surcar. Normalmente la pulida lleva 1–2 pases.'},
    {k:['surcada','surcar','surco','surcador'], t:'Surcada', d:'Abre los surcos donde se siembra la caña (en Riopaila normalmente a 1.5–1.75 m entre surcos). Es la última labor de preparación: una suerte surcada queda lista para siembra.'},
    {k:['nivelacion','nivelar','land plane','landplane','n1','n2','n3','n4'], t:'Nivelación', d:'Corrige el relieve para que el agua de riego corra y drene de forma uniforme. Puede ser por m³ movidos con GPS/láser, por hectárea según el movimiento (bajo < 240 m³/ha, medio 240–400, medio-alto) o con land plane (niveladora de arrastre para el afinado final). En el presupuesto 2027, N1 a N4 indican de mínimo a muy alto movimiento de tierra.'},
    {k:['canterizador','canterizar','cantero'], t:'Canterizador', d:'Implemento que conforma canteros o camas elevadas para mejorar el drenaje superficial en suelos pesados o con nivel freático alto.'},
    {k:['arado cincel','cincel'], t:'Arado cincel', d:'Labranza vertical que afloja el suelo sin voltearlo, a menor profundidad que el subsuelo. Conserva mejor la estructura del suelo que la rastra.'},
    {k:['bandereo','banderear','bandera'], t:'Bandereo', d:'Marcación en campo con banderas (en metros) que guía la siembra, los surcos o los trazos de diseño antes de entrar con la maquinaria.'},
    {k:['semillero','semilla'], t:'Semillero', d:'Suerte que provee la semilla (trozos de tallo) para sembrar otra. En la ruta de siembra se indica de qué semillero sale la semilla de cada suerte.'},
    {k:['dias de lucro','lucro','lucro cesante'], t:'Días de lucro', d:'Días que la suerte lleva sin producir desde el último corte (cosecha) mientras pasa por la renovación. Mientras más días, más se pierde por tener la tierra parada; por eso se priorizan las suertes con más días.'},
    {k:['renovacion','renovar','plantilla','soca'], t:'Renovación', d:'Cuando una suerte de caña baja su producción después de varios cortes (socas), se renueva: se destruye la cepa, se prepara el suelo y se siembra de nuevo (la primera cosecha es la "plantilla"). El comité APS sigue ese proceso: adecuación, preparación y siembra.'},
    {k:['aps','adecuacion','preparacion'], t:'APS', d:'Adecuación, Preparación y Siembra. Agrupa las labores para renovar una suerte: adecuación (topografía, nivelación, drenajes, vías), preparación (descepada, subsuelo, rastra, pulida, surcada) y siembra.'},
    {k:['topografia','levantamiento','altimetrico','planimetrico','perfiles','agform','diseño 3d'], t:'Topografía', d:'Levantamiento altimétrico (alturas) y planimétrico (linderos y áreas) para diseñar nivelación, riego y drenajes. El diseño 3D (AgForm) calcula cortes y rellenos para nivelar con GPS.'},
    {k:['motoniveladora','motoniveladoras'], t:'Motoniveladora', d:'Máquina amarilla con cuchilla central para conformar y mantener vías, cunetas, rondas y terraplenes. Se cobra por hora.'},
    {k:['retroexcavadora','retro','excavadora','miniexcavadora','oruga','enllantada'], t:'Retroexcavadora', d:'Excava canales, zanjas de drenaje, limpia acequias y carga material. La enllantada es más rápida entre sitios; la de oruga (ej. CAT 312) tiene más fuerza y estabilidad en terreno blando. Se cobra por hora.'},
    {k:['bulldozer','buldozer','buldocer','bulldocer','d5','topadora'], t:'Bulldozer', d:'Tractor de orugas con hoja frontal para mover grandes volúmenes de tierra: conformación de lotes, rondas, diques y nivelación gruesa. Se cobra por hora o por m³.'},
    {k:['camabaja','cama baja'], t:'Camabaja', d:'Tractomula con plataforma baja para trasladar maquinaria pesada entre haciendas. Se cobra por movimiento según la distancia (0–5 km, > 5 km).'},
    {k:['balasto','afirmado','recebo'], t:'Balasto', d:'Material granular (piedra y arena) para afirmar vías internas y rampas. El "limpio" tiene menos finos y drena mejor que el "sucio". Se paga por m³ transportado.'},
    {k:['dique','diques','jarillon','terraplen'], t:'Diques', d:'Terraplenes de tierra compactada que protegen las suertes de inundaciones de ríos y zanjones. Se revisan (grietas, filtraciones, madrigueras, erosión), se mantienen y se mejoran con plan anual.'},
    {k:['drenaje','drenajes','entubado','freatico','freatimetro','freatimetrico','conductividad'], t:'Drenajes', d:'Sacan el exceso de agua del suelo. Los estudios freatimétricos miden el nivel del agua subterránea con pozos de observación; la conductividad hidráulica mide qué tan rápido pasa el agua por el suelo. Con eso se diseñan drenajes abiertos (zanjas) o entubados (tubería perforada enterrada).'},
    {k:['riego','acequia','canal','canales','compuerta','sifon'], t:'Riego', d:'En caña se riega casi siempre por gravedad (surcos alimentados por acequias y canales con compuertas o sifones). La nivelación y la pendiente del surco definen qué tan uniforme queda el riego.'},
    {k:['alcantarilla','box culvert','box coulvert','puente','obra de arte','obras civiles','cabezote'], t:'Obras civiles de campo', d:'Obras menores para el riego, el drenaje y las vías: alcantarillas en tubo o box culvert, cabezotes, compuertas, pasos de agua, revestimiento de canales y mantenimiento de infraestructura administrativa y viviendas.'},
    {k:['compactacion','compactado','pisoteo'], t:'Compactación', d:'Endurecimiento del suelo por el paso de maquinaria y cosecha, sobre todo en suelo húmedo. Reduce raíces e infiltración; se corrige con subsuelo y se previene con tráfico controlado y entrando con el suelo en el punto de humedad adecuado.'},
    {k:['abono mecanico','abonar','fertilizacion'], t:'Abono mecánico', d:'Aplicación de fertilizante con abonadora acoplada al tractor, a tasa fija por hectárea, en plantillas o socas (2x1 o 4x1 según los surcos que cubre por pase).'},
    {k:['variedad','variedades','cc 01-1940','cenicana'], t:'Variedades', d:'Las variedades CC (de Cenicaña, Colombia), como CC 01-1940, CC 11-595 o CC 13-2035, se eligen por productividad, contenido de sacarosa y adaptación a cada zona agroecológica.'},
    {k:['zona agroecologica','agroecologica'], t:'Zona agroecológica', d:'Clasificación de cada suerte por suelo y humedad (ej. 1H2). Sirve para escoger la variedad más adecuada.'},
    {k:['combustible','acpm','tanqueo','aforo'], t:'Combustible', d:'Administración del ACPM de la maquinaria: entregas, registro de tanqueos y aforos (medir el consumo real de cada equipo por hora o por hectárea).'},
    // ── Suelos ──
    {k:['textura','arcilla','arcilloso','limo','limoso','arenoso','franco'], t:'Textura del suelo', d:'Proporción de arena, limo y arcilla. Los suelos arcillosos retienen más agua y nutrientes pero drenan lento y se compactan; los arenosos drenan rápido y retienen poco; los francos son los más equilibrados para la caña.'},
    {k:['densidad aparente'], t:'Densidad aparente', d:'Masa de suelo seco por volumen (g/cm³). Valores altos (más de 1.5–1.6 en suelos finos) indican compactación y restricción de raíces.'},
    {k:['penetrometro','resistencia a la penetracion'], t:'Penetrómetro', d:'Instrumento que mide la resistencia del suelo a la penetración (kPa o MPa) para ubicar capas compactadas y decidir profundidad de subsuelo. Por encima de ~2 MPa las raíces crecen con dificultad.'},
    {k:['capacidad de campo','punto de marchitez','agua disponible','humedad del suelo'], t:'Humedad del suelo', d:'Capacidad de campo: agua que queda tras drenar el exceso. Punto de marchitez: humedad en que la planta ya no puede extraer agua. La diferencia es el agua disponible, base para programar el riego.'},
    {k:['materia organica'], t:'Materia orgánica', d:'Restos vegetales y animales descompuestos. Mejora estructura, retención de agua y nutrientes. Dejar residuos de cosecha (trash) y aplicar compost o cachaza ayuda a mantenerla.'},
    {k:['ph','acidez','salinidad','sodicidad','encalado','cal agricola','yeso'], t:'pH, salinidad y enmiendas', d:'El pH indica acidez (la caña va bien entre 5.5 y 7.5). La salinidad se mide con la conductividad eléctrica y el sodio con el PSI. Se corrigen con enmiendas: cal para acidez, yeso agrícola para sodio, más buen drenaje para lavar sales.'},
    {k:['erosion','escorrentia','carcava'], t:'Erosión', d:'Pérdida de suelo por agua o viento. Se controla con buena nivelación, pendientes suaves de surco, cobertura y obras de manejo de aguas (cunetas, disipadores, trinchos).'},
    {k:['curvas de nivel','pendiente','cota','altimetria'], t:'Pendiente y curvas de nivel', d:'La pendiente es el desnivel por distancia (%, o m por cada 100 m). Las curvas de nivel unen puntos de igual cota. En riego por surcos se buscan pendientes suaves y uniformes (del orden de 0.1–0.5 %) para que el agua avance sin erosionar.'},
    // ── Riego y drenaje ──
    {k:['evapotranspiracion','eto','etc','kc','coeficiente de cultivo'], t:'Evapotranspiración', d:'Agua que pierde el cultivo por evaporación del suelo y transpiración. ETc = ETo × Kc: la ETo sale del clima y el Kc depende de la etapa del cultivo. Es la base para calcular cuánta agua regar.'},
    {k:['lamina de riego','lamina','frecuencia de riego','turno de riego'], t:'Lámina y frecuencia de riego', d:'La lámina es la altura de agua aplicada (mm; 1 mm = 10 m³/ha). La frecuencia es cada cuántos días se riega, según el agua disponible del suelo y el consumo del cultivo.'},
    {k:['eficiencia de riego','eficiencia'], t:'Eficiencia de riego', d:'Porcentaje del agua aplicada que realmente queda para el cultivo. Gravedad por surcos ~40–60 %, aspersión ~70–80 %, goteo ~90 %. Se mejora con nivelación, surcos de longitud adecuada y riego alterno o con caudal reducido.'},
    {k:['caudal','litros por segundo','l s','aforo de canal','vertedero','parshall','molinete'], t:'Caudal y aforos', d:'Caudal es el volumen de agua por tiempo (L/s o m³/s). Se afora con vertederos, canaletas Parshall, molinete o método volumétrico. Q = V × A (velocidad por área de la sección).'},
    {k:['manning','seccion hidraulica','canal trapezoidal','talud'], t:'Diseño de canales', d:'Los canales se dimensionan con la ecuación de Manning (caudal según sección, pendiente y rugosidad n). En tierra se usan secciones trapezoidales con taludes 1:1 a 1.5:1; revestidos en concreto soportan más velocidad sin erosión.'},
    {k:['aspersion','goteo','riego localizado','pivote','cañon','microaspersion'], t:'Métodos de riego', d:'Gravedad (surcos), aspersión (cañones, pivotes, enrolladores) y localizado (goteo superficial o subterráneo). El goteo ahorra más agua y permite fertirriego, pero cuesta más instalar y mantener.'},
    {k:['nivel freatico','tabla de agua','piezometro','pozo de observacion'], t:'Nivel freático', d:'Profundidad del agua subterránea. En caña conviene mantenerlo por debajo de ~1–1.2 m; si sube, las raíces se asfixian. Se monitorea con pozos de observación o piezómetros.'},
    {k:['drenaje superficial','drenaje subterraneo','zanja','colector','espaciamiento de drenes'], t:'Tipos de drenaje', d:'Superficial: saca el agua encharcada (zanjas, cunetas, nivelación). Subterráneo: baja el nivel freático con zanjas profundas o tubería perforada; el espaciamiento entre drenes se calcula con la conductividad hidráulica y la recarga (ej. ecuación de Hooghoudt). Los drenes descargan a colectores.'},
    {k:['reservorio','jaguey','pozo profundo','bombeo','bomba'], t:'Fuentes y bombeo', d:'El agua viene de ríos (bocatomas), pozos profundos o reservorios. Una bomba se elige por caudal y altura dinámica total (m); su potencia aproximada es P (kW) ≈ Q (m³/s) × H (m) × 9.81 / eficiencia.'},
    // ── Maquinaria y mecanización ──
    {k:['potencia','hp','caballos','toma de fuerza','tdf','pto'], t:'Potencia del tractor', d:'Se mide en HP o kW (1 HP ≈ 0.746 kW). La potencia en la barra de tiro es menor que la del motor por pérdidas de patinaje y rodadura. La toma de fuerza (TDF) mueve implementos rotativos a 540 o 1000 rpm.'},
    {k:['patinaje','lastre','lastrado'], t:'Patinaje y lastre', d:'Patinaje es cuánto giran las ruedas sin avanzar. Lo ideal en labranza es 10–15 %; más patinaje gasta combustible y compacta. Se corrige con lastre (pesos o agua en llantas) o bajando la carga.'},
    {k:['capacidad operativa','capacidad de campo operativa','rendimiento operativo','ha por hora','eficiencia de campo'], t:'Capacidad operativa', d:'Hectáreas por hora que hace un equipo: ancho de trabajo (m) × velocidad (km/h) ÷ 10 × eficiencia de campo (giros, tiempos muertos; típico 65–85 %). Sirve para programar frentes y estimar costos.'},
    {k:['costo horario','costo de maquinaria','depreciacion'], t:'Costo de maquinaria', d:'Costo por hora = costos fijos (depreciación, intereses, seguros) + variables (combustible, lubricantes, llantas, reparaciones, operador). Dividido por la capacidad operativa da el costo por hectárea.'},
    {k:['mantenimiento preventivo','mantenimiento','horometro','engrase','cambio de aceite','cambia el aceite','aceite del motor','filtros'], t:'Mantenimiento de maquinaria', d:'Preventivo por horas de horómetro (cambio de aceites y filtros, engrase, revisión de llantas y rodamientos). Reduce varadas en plena preparación y alarga la vida útil.'},
    {k:['agricultura de precision','gps','rtk','piloto automatico','trafico controlado'], t:'Agricultura de precisión', d:'Uso de GPS/RTK (precisión de centímetros), piloto automático y mapas para nivelar, surcar recto y controlar el tráfico (la maquinaria siempre por las mismas huellas), reduciendo compactación y traslapes.'},
    {k:['drone','dron','fotogrametria','ortofoto','lidar'], t:'Drones y fotogrametría', d:'Los drones generan ortofotos y modelos de elevación para medir áreas, revisar germinación, detectar encharcamientos y apoyar el diseño de nivelación y drenajes.'},
    {k:['sig','gis','qgis','arcgis','shapefile','sistema de informacion geografica'], t:'SIG', d:'Sistema de Información Geográfica: mapas de suertes con sus datos (área, variedad, suelos, labores). Permite planear rutas de maquinaria, drenajes y renovación.'},
    {k:['cosecha mecanizada','cosechadora','alce','corte mecanico'], t:'Cosecha mecanizada', d:'La cosechadora corta y pica la caña en trozos y la descarga a vagones. Exige surcos y bordes bien conformados, sin piedras ni tocones, y suelo con humedad adecuada para no compactar.'},
    // ── Caña y siembra ──
    {k:['siembra','sembrar','chorrillo','trozos','yemas','esquejes'], t:'Siembra de caña', d:'Se siembran trozos de tallo (esquejes) con 2–3 yemas, a chorrillo continuo en el fondo del surco, y se tapan con poca tierra. Se calculan unas 8–10 t de semilla por hectárea; la semilla debe venir sana de semilleros jóvenes.'},
    {k:['germinacion','resiembra','fallas','poblacion'], t:'Germinación y resiembra', d:'Se evalúa a las 4–6 semanas contando brotes o metros de falla. Si las fallas son grandes se resiembra pronto para no perder población.'},
    {k:['macollamiento','macolla','ahijamiento'], t:'Macollamiento', d:'Etapa en que la planta produce nuevos tallos desde la base. Necesita buena humedad, luz y nitrógeno; define cuántos tallos molibles tendrá la suerte.'},
    {k:['madurante','maduracion','sacarosa','brix','pol'], t:'Maduración', d:'Etapa final en que la caña acumula sacarosa. Se mide con Brix y Pol. A veces se aplica madurante químico semanas antes de cosecha para concentrar azúcar.'},
    {k:['tch','tah','toneladas de caña','productividad','rendimiento'], t:'TCH y TAH', d:'TCH: toneladas de caña por hectárea. TAH: toneladas de azúcar por hectárea (TCH × rendimiento). Son los indicadores principales de productividad de una suerte.'},
    {k:['edad de corte','meses de corte','ciclo'], t:'Edad de corte', d:'Meses desde la siembra o el corte anterior hasta la cosecha (en el valle del Cauca normalmente 12–14 meses).'},
    {k:['arroz','rotacion','rotar cultivos'], t:'Rotación con arroz', d:'Sembrar arroz u otro cultivo entre ciclos de caña rompe ciclos de plagas y enfermedades, aprovecha la adecuación y genera ingresos mientras la suerte se renueva.'},
    {k:['malezas','herbicida','preemergente','control de malezas'], t:'Control de malezas', d:'Las malezas compiten fuerte en los primeros 3–4 meses. Se controlan con herbicidas preemergentes y posemergentes, cultivo mecánico y buena población de caña que cierre rápido.'},
    {k:['fertilizacion','nitrogeno','fosforo','potasio','urea','npk'], t:'Fertilización', d:'Nitrógeno, fósforo y potasio según análisis de suelo y foliar. El nitrógeno se aplica normalmente entre los 2 y 4 meses; el fósforo conviene al fondo del surco en la siembra.'},
    {k:['plagas','diatraea','barrenador','salivazo','control biologico'], t:'Plagas', d:'Las principales en caña son el barrenador (Diatraea) y el salivazo. Se manejan sobre todo con control biológico (moscas y avispas parasitoides), monitoreo y variedades tolerantes.'},
    // ── Ingeniería civil ──
    {k:['concreto','hormigon','resistencia del concreto','psi','mpa','fc'], t:'Concreto', d:'Mezcla de cemento, arena, grava y agua. Su resistencia (f\'c) se da en MPa o psi a 28 días: 21 MPa (3000 psi) es común en obras menores. Mientras menos agua (relación agua/cemento baja), más resistente. Hay que curarlo (mantenerlo húmedo) al menos 7 días.'},
    {k:['dosificacion','mezcla 1 2 3','proporcion de mezcla','bultos de cemento'], t:'Dosificación del concreto', d:'Mezclas típicas por volumen: 1:2:3 (cemento:arena:grava) para unos 3000 psi, y 1:2:4 para unos 2500 psi. Como referencia, 1 m³ de concreto 1:2:3 lleva unos 7 bultos de 50 kg de cemento. Para obras importantes se diseña la mezcla.'},
    {k:['acero de refuerzo','varilla','hierro','estribos','recubrimiento'], t:'Acero de refuerzo', d:'Las varillas (3/8", 1/2", 5/8"…) toman la tracción que el concreto no resiste. Deben llevar recubrimiento de concreto (≈ 5–7.5 cm en contacto con suelo o agua) para no oxidarse; los estribos amarran y resisten cortante.'},
    {k:['slump','asentamiento','cono de abrams','cilindros','ensayo de concreto'], t:'Slump y ensayos del concreto', d:'El slump o asentamiento (cono de Abrams) mide la manejabilidad del concreto fresco: 7–10 cm es típico para obras vaciadas a mano. La resistencia se verifica con cilindros fallados a 7, 14 y 28 días.'},
    {k:['mortero','pañete','repello','pega'], t:'Mortero', d:'Mezcla de cemento, arena y agua (sin grava) para pegar ladrillo o bloque y para pañetes. Proporciones comunes 1:3 a 1:5 según el uso.'},
    {k:['mamposteria','ladrillo','bloque'], t:'Mampostería', d:'Muros de ladrillo o bloque pegados con mortero. La confinada lleva columnetas y vigas de amarre en concreto reforzado para resistir sismo.'},
    {k:['cimentacion','zapata','cimiento','viga de cimentacion','pilote'], t:'Cimentación', d:'Transmite las cargas al suelo. Zapatas aisladas o corridas para obras livianas; pilotes cuando el suelo firme está profundo. Se desplanta sobre suelo firme, nunca sobre relleno sin compactar o capa orgánica.'},
    {k:['compactacion de suelos','proctor','vibrocompactador','rana','canguro','rodillo'], t:'Compactación de rellenos', d:'Los rellenos se compactan en capas de 15–30 cm con humedad cercana a la óptima del ensayo Proctor; se exige normalmente 90–95 % del Proctor. Rana o canguro en sitios estrechos, vibrocompactador en vías y terraplenes.'},
    {k:['vias','via interna','carreteable','afirmado','subrasante','base granular','bombeo de via'], t:'Vías internas', d:'Estructura: subrasante compactada, subbase y base granular (afirmado o balasto). Llevan bombeo (inclinación transversal del 2–4 %) y cunetas para sacar el agua: el agua es el principal enemigo de una vía.'},
    {k:['cuneta','cunetas','badén','baden'], t:'Cunetas y badenes', d:'Las cunetas recogen el agua de la vía y la llevan a un drenaje. El badén es un paso de agua a nivel de la vía, revestido, para cruces de agua poco frecuentes.'},
    {k:['tuberia','tubo de concreto','pvc','novafort','diametro de alcantarilla'], t:'Tuberías y alcantarillas', d:'Las alcantarillas en tubo de concreto o PVC estructural (tipo Novafort) se dimensionan por el caudal de diseño. Necesitan buena cama de apoyo, relleno compactado por capas y una cobertura mínima (≈ 0.6 m bajo vías de maquinaria pesada) o una losa de protección.'},
    {k:['muro de contencion','gavion','gaviones','enrocado','proteccion de orillas'], t:'Muros y protección de orillas', d:'Muros de contención en concreto o gaviones (canastas de malla rellenas de piedra), que son flexibles y drenantes. El enrocado protege orillas de ríos y zanjones contra la socavación.'},
    {k:['socavacion','socavar'], t:'Socavación', d:'Erosión del lecho o de las orillas por la fuerza del agua, que deja sin apoyo cimientos, alcantarillas o diques. Se previene con enrocado, dentellones, disipadores y velocidades de agua controladas.'},
    {k:['disipador','caida','rapida','escalones'], t:'Disipadores de energía', d:'Estructuras (caídas, rápidas escalonadas, pozos amortiguadores) que bajan la velocidad del agua en cambios de nivel para evitar erosión aguas abajo.'},
    {k:['movimiento de tierras','corte y relleno','volumen de tierra','m3 de tierra','abundamiento','esponjamiento'], t:'Movimiento de tierras', d:'Se calcula el volumen de corte y relleno a partir de la topografía (secciones o modelo 3D). Al excavar la tierra se esponja (+20–30 % de volumen suelto) y al compactar se reduce; hay que tenerlo en cuenta para volquetas y rellenos.'},
    {k:['presupuesto de obra','apu','analisis de precios unitarios','cantidades de obra'], t:'Presupuesto de obra', d:'Se arma con las cantidades de obra (m³, m², ml, und) por sus análisis de precios unitarios (APU: materiales, equipo, mano de obra y transporte), más administración, imprevistos y utilidad (AIU) si es contratada.'},
    {k:['interventoria','supervision de obra','bitacora','acta de obra'], t:'Supervisión de obra', d:'Verificar que la obra se haga según diseño, especificaciones, cantidades y cronograma: bitácora diaria, control de materiales, ensayos (cilindros de concreto, densidades de campo), actas de avance y de recibo.'},
    {k:['seguridad','sst','trabajo en alturas','excavaciones seguras','epp'], t:'Seguridad en obra', d:'Elementos de protección personal, señalización, permisos para trabajos de alto riesgo (alturas, excavaciones de más de 1.5 m con entibado o taludes, trabajos en caliente) y distancia segura alrededor de maquinaria en movimiento.'},
    {k:['geotextil','geomembrana','geomalla'], t:'Geosintéticos', d:'Geotextil: separa y filtra (evita que el suelo fino se mezcle con el material granular o tape un dren). Geomembrana: impermeabiliza reservorios y canales. Geomalla: refuerza bases de vías y rellenos.'},
    {k:['impermeabilizacion','filtracion','fuga de canal','revestimiento'], t:'Revestimiento de canales', d:'Revestir en concreto, geomembrana o suelo-cemento reduce las pérdidas por infiltración, el mantenimiento y la erosión. Conviene donde el canal pasa por suelos arenosos o de alta filtración.'},
    {k:['unidades','conversion','hectarea','plaza','fanegada','cuadra'], t:'Unidades de área', d:'1 ha = 10.000 m². En el valle se usa la plaza (≈ 0.64 ha = 6.400 m²) y la fanegada o cuadra (≈ 0.64 ha en el Valle; en otras regiones varía). 1 m³/ha = 0.1 mm de lámina.'},
    // ── Mecanización agrícola (ampliado) ──
    {k:['tipos de tractor','tractor articulado','tractor de orugas','doble traccion','4x4','tractor 4wd'], t:'Tipos de tractor', d:'2WD (tracción sencilla) para labores livianas; doble tracción asistida (MFWD/4x4) para la mayoría de labores de preparación; articulados 4WD de alta potencia para subsuelo y rastras pesadas; y de orugas cuando se necesita máxima tracción y menor compactación en suelos húmedos o pesados.'},
    {k:['seleccion de tractor','que tractor','potencia requerida','hp por brazo','hp necesarios'], t:'Selección del tractor', d:'El tractor se elige por la fuerza de tiro del implemento: ancho o número de cuerpos × profundidad × resistencia del suelo. Como referencia general, el subsuelo pide del orden de 40–70 HP por brazo según profundidad y suelo, y las rastras pesadas de 8–12 HP por disco. Siempre se valida en campo con el patinaje (10–15 %) y la velocidad lograda.'},
    {k:['enganche tres puntos','tres puntos','categoria de enganche','control de tiro','control de posicion','control de esfuerzo'], t:'Enganche de tres puntos', d:'Sistema hidráulico que levanta y lleva los implementos integrales. Viene en categorías (I, II, III, IV) según el tamaño del tractor. El control de posición mantiene la altura fija; el control de tiro (esfuerzo) sube o baja el implemento según la carga para mantener la tracción en suelos variables.'},
    {k:['hidraulico','remotos','salidas hidraulicas','cilindro hidraulico'], t:'Sistema hidráulico del tractor', d:'Da potencia a cilindros y motores de los implementos por las salidas remotas. Lo importante: caudal (L/min), presión (bar) y número de remotos. Se revisan acoples limpios, mangueras sin fugas y el nivel y filtro del aceite hidráulico.'},
    {k:['llantas','neumaticos','presion de inflado','radiales','duales'], t:'Llantas y presión de inflado', d:'Inflar según la carga y la velocidad (tabla del fabricante). Menos presión aumenta la huella y reduce el patinaje y la compactación; demasiada baja daña la llanta. Las radiales y las duales reparten mejor el peso. Revisar el inflado en frío y antes de labores pesadas.'},
    {k:['consumo de combustible','litros por hora','consumo del tractor','gasto de acpm'], t:'Consumo de combustible', d:'Depende de la carga del motor. Como referencia, a plena carga un motor diésel gasta cerca de 0,22 L por HP por hora; en trabajo real promedio suele estar entre la mitad y dos tercios de eso. Se controla con aforos: litros tanqueados ÷ horas de horómetro (L/h) o ÷ hectáreas (L/ha).'},
    {k:['velocidad de trabajo','velocidad de labor','km h'], t:'Velocidades de trabajo', d:'Referencias típicas: subsuelo 4–6 km/h, rastra 6–8 km/h, rastrillo/pulida 7–10 km/h, surcada 5–7 km/h, aplicación de herbicida 6–8 km/h. Ir más rápido de lo recomendado empeora la calidad de la labor y desgasta el equipo.'},
    {k:['vida util','horas de vida','reemplazo de maquinaria','renovar tractor','cuanto dura un tractor','duracion de un tractor'], t:'Vida útil de la maquinaria', d:'Un tractor agrícola dura del orden de 10.000 a 16.000 horas con buen mantenimiento; los implementos de labranza menos, por el desgaste de discos, puntas y rodamientos. Se reemplaza cuando el costo de reparación por hora supera el de un equipo nuevo o la disponibilidad cae.'},
    {k:['disponibilidad mecanica','disponibilidad','varadas','tiempo perdido'], t:'Disponibilidad mecánica', d:'Porcentaje del tiempo programado en que el equipo está listo para trabajar: (horas programadas − horas varado) ÷ horas programadas × 100. Lo deseable es superar el 85–90 %. Se mejora con mantenimiento preventivo, repuestos críticos en bodega y diagnóstico oportuno.'},
    {k:['rastra de discos','rastra tandem','rastra excentrica','rastra pesada','disco dentado'], t:'Rastras de discos', d:'Excéntrica (offset) o tándem, con discos lisos o dentados (los dentados cortan mejor la cepa y el residuo). Se regulan el ángulo de las secciones (más ángulo = más corte y profundidad) y la nivelación del bastidor para que trabaje parejo.'},
    {k:['subsolador','brazos del subsuelo','punta del subsuelo','profundidad del subsuelo'], t:'Subsolador: regulación', d:'Profundidad por debajo de la capa compactada (verificar con penetrómetro o calicata), suelo ni muy húmedo ni muy seco (en friabilidad), separación entre brazos de 1 a 1,5 veces la profundidad y puntas en buen estado. En suelo húmedo no rompe: hace "canal" y compacta las paredes.'},
    {k:['arado de discos','arado de vertedera','vertedera','rotavator','rotovator','fresadora'], t:'Arados y rotativos', d:'El arado de discos o de vertedera voltea el suelo (más aireación, pero más pérdida de humedad y materia orgánica). El rotavator o fresadora desmenuza fino con la toma de fuerza; deja buena cama pero, usado en exceso, destruye la estructura y forma piso de arado.'},
    {k:['cultivadora','cultivador','aporque','desaporque'], t:'Cultivo mecánico', d:'Labores entre surcos después de la siembra: controlar malezas, aflojar el suelo, incorporar fertilizante y aporcar (arrimar tierra a la cepa). Se hacen con cultivadoras de brazos o discos, a poca profundidad para no dañar raíces.'},
    {k:['calibracion','calibrar fumigadora','calibrar aspersora','volumen de aplicacion','boquillas'], t:'Calibración de la fumigadora', d:'Volumen (L/ha) = caudal por boquilla (L/min) × 600 ÷ [velocidad (km/h) × separación entre boquillas (m)]. Se mide el caudal real de cada boquilla con probeta (variación máxima ±10 %), se fija la velocidad y la presión, y se cambian las boquillas gastadas.'},
    {k:['calibrar abonadora','calibracion de abonadora','dosis de fertilizante'], t:'Calibración de la abonadora', d:'Se recoge lo que sale en un tramo conocido (ej. 50 m) por cada salida, se pesa y se pasa a kg/ha según el ancho cubierto. Se ajusta la apertura hasta lograr la dosis y se revisa que todas las salidas entreguen parecido.'},
    {k:['cosechadora de caña','alzadora','vagones canero','tractomula','transporte de caña','hd'], t:'Equipos de cosecha y transporte', d:'Cosechadora (corte y picado), alzadora (cargue de caña de corte manual), vagones autovolteo o HD para el transbordo en campo y tractomulas o trenes cañeros hacia la fábrica. El tráfico de estos equipos es la principal causa de compactación: se recomiendan calles de tránsito y suelo no saturado.'},
    {k:['seguridad en maquinaria','seguridad con tractores','seguridad del tractor','rops','cabina','guarda de la toma de fuerza','volcamiento'], t:'Seguridad con maquinaria', d:'Tractores con estructura antivuelco (ROPS) y cinturón puesto; guardas en la toma de fuerza y cardanes; nadie entre el tractor y el implemento al enganchar; apagar el motor y bajar el implemento antes de reparar; no llevar pasajeros; cuidado con pendientes y bordes de canales.'},
    {k:['cargador','pala cargadora','minicargador','bobcat'], t:'Cargador y minicargador', d:'El cargador frontal llena volquetas y mueve material suelto (arena, balasto, tierra). El minicargador es para espacios estrechos y obras menores. Se dimensiona por la capacidad del balde (m³) y la altura de descargue.'},
    {k:['volqueta','volquetas','viajes de material','sencilla','doble troque'], t:'Volquetas', d:'Transportan material: sencilla de 6–7 m³ y doble troque de 12–14 m³ aproximadamente. Para calcular viajes se divide el volumen suelto (con esponjamiento) por la capacidad. Se paga por viaje, por m³ o por m³-km según la distancia.'},
    {k:['rendimiento de excavadora','produccion de excavadora','metros cubicos por hora','ciclo de la retro'], t:'Rendimiento de una excavadora', d:'Producción (m³/h) = capacidad del cucharón × factor de llenado (0,8–1,0) × ciclos por hora × eficiencia (≈ 0,75–0,85). Un ciclo dura unos 20–30 s en excavación normal; sube con material duro, profundidad grande o giros amplios.'},
    {k:['vibrocompactador','rodillo vibratorio','compactador pata de cabra','pata de cabra','rodillo liso'], t:'Equipos de compactación', d:'Rodillo pata de cabra para arcillas (diques, terraplenes); rodillo liso vibratorio para materiales granulares (bases, afirmados); rana o canguro en zanjas y sitios estrechos. Se compacta en capas delgadas con la humedad cercana a la óptima.'},
    // ── Obras civiles (ampliado) ──
    {k:['replanteo','estacas','bm','mojon','cota de referencia','punto de control'], t:'Replanteo', d:'Pasar el diseño al terreno: con estación total, nivel o GPS se ubican ejes, cotas y bordes con estacas, a partir de puntos de control fijos (BM o mojones). Se verifica antes de excavar o rellenar y se deja registro de las cotas.'},
    {k:['estacion total','nivel de precision','nivel topografico','gps diferencial'], t:'Equipos de topografía', d:'Nivel: diferencias de altura (nivelación, pendientes de canales y drenajes). Estación total: ángulos y distancias para levantamientos y replanteo. GPS diferencial/RTK: posición con precisión de centímetros en campo abierto; ideal para nivelación de lotes y diseño de drenajes.'},
    {k:['excavacion','zanja','entibado','talud de excavacion','estabilidad de talud'], t:'Excavaciones y taludes', d:'Las zanjas profundas (más de 1,5 m) necesitan entibado o taludes estables para evitar derrumbes: en suelos firmes 1:1 y en suelos blandos o saturados más tendidos (1:1,5 o más). El material excavado se deja a más de 60 cm del borde y se controla el agua (bombeo).'},
    {k:['formaleta','encofrado','desencofrar','desencofrado'], t:'Formaleta (encofrado)', d:'Molde de madera o metálico que da forma al concreto. Debe ser firme, estanco y aceitado. Como referencia, los costados de muros y vigas se retiran a los 1–3 días y los fondos de losas y vigas con su puntal a los 14–28 días, según el tamaño y la resistencia alcanzada.'},
    {k:['vibrado','vibrador de concreto','hormigueros en concreto','curado','curar el concreto','cura el concreto','curado del concreto'], t:'Vaciado, vibrado y curado', d:'El concreto se vacía por capas y se vibra para sacar el aire y evitar hormigueros (sin sobrevibrar, que separa el agregado). Después se cura manteniéndolo húmedo al menos 7 días (riego, costales húmedos, plástico o curador) para que alcance su resistencia y no se fisure.'},
    {k:['concreto ciclopeo','ciclopeo','solado','concreto de limpieza'], t:'Concreto ciclópeo y solado', d:'Ciclópeo: concreto con piedra grande (típicamente 60 % concreto y 40 % piedra) para cimientos, muros de gravedad y cabezotes. Solado o concreto de limpieza: capa delgada (≈ 5 cm) de concreto pobre bajo cimientos para trabajar limpio y proteger el acero.'},
    {k:['traslapo','empalme de varilla','gancho','nsr 10','nsr-10','norma sismo resistente'], t:'Acero: traslapos y NSR-10', d:'La NSR-10 es el reglamento colombiano de construcción sismo resistente. Los empalmes de varillas por traslapo deben tener la longitud que pide la norma (del orden de 40 veces el diámetro, según el caso), con ganchos y recubrimientos reglamentarios. Las obras importantes requieren diseño estructural firmado.'},
    {k:['cabezote','aletas','cabezal de alcantarilla','muro de cabeza'], t:'Cabezotes y aletas', d:'Estructuras en concreto en la entrada y salida de alcantarillas que encauzan el agua, sostienen el relleno y evitan la socavación. Llevan dentellón (pantalla enterrada) y, si la velocidad es alta, enrocado o disipador a la salida.'},
    {k:['sifon invertido','sifon','puente canal','acueducto'], t:'Sifones y puentes canal', d:'Para cruzar un canal bajo una vía o un cauce se usa un sifón invertido (tubería a presión que baja y vuelve a subir; necesita rejilla y limpieza). Para pasar por encima de un obstáculo se usa un puente canal (acueducto) en concreto o metálico.'},
    {k:['compuerta','compuertas','vertedero de excesos','aliviadero'], t:'Compuertas y aliviaderos', d:'Las compuertas (deslizantes, de volante o tipo charnela) regulan y reparten el caudal de riego o drenaje. El aliviadero o vertedero de excesos deja salir el agua sobrante de un canal o reservorio sin que se desborde.'},
    {k:['estacion de bombeo','carcamo','pozo humedo','rejilla','bomba de drenaje'], t:'Estación de bombeo de drenaje', d:'Partes: canal de llegada, rejilla para basuras, cárcamo o pozo húmedo, bomba y motor, tubería de descarga con válvula o compuerta de retención, tablero eléctrico y caseta. Se dimensiona por el caudal a evacuar (área drenada × coeficiente de drenaje) y la altura total de bombeo.'},
    {k:['curva de la bomba','punto de operacion','npsh','cavitacion','golpe de ariete'], t:'Bombas: conceptos clave', d:'La curva de la bomba relaciona caudal y altura; el punto de operación es donde cruza la curva del sistema. NPSH disponible debe superar al requerido para evitar cavitación (ruido, vibración, desgaste del impulsor). El golpe de ariete es la sobrepresión por cierre o arranque brusco; se controla con arranque suave o variador y válvulas adecuadas.'},
    {k:['metodo racional','caudal de diseno','caudal de escorrentia','q c i a'], t:'Caudal de diseño (método racional)', d:'Para cuencas pequeñas: Q (m³/s) = C × i × A ÷ 360, con C coeficiente de escorrentía (0–1), i intensidad de lluvia (mm/h) para el periodo de retorno y la duración elegidos, y A área en hectáreas. Con ese caudal se dimensionan cunetas, alcantarillas y canales.'},
    {k:['periodo de retorno','tr','lluvia de diseno','intensidad de lluvia','idf'], t:'Periodo de retorno', d:'Tiempo promedio en que una lluvia o creciente de cierta magnitud se iguala o supera. Obras menores de drenaje se diseñan para 5–10 años, alcantarillas de vías para 10–25 y diques u obras críticas para 50–100 años. Las curvas IDF dan la intensidad según duración y periodo.'},
    {k:['borde libre','ancho de corona','corona del dique','berma','diseno de dique'], t:'Diseño de diques', d:'Altura = nivel máximo esperado del río + borde libre (margen de seguridad). Corona lo bastante ancha para el tránsito de vigilancia y maquinaria; taludes tendidos y protegidos con pasto o enrocado; material arcilloso compactado por capas y, si hay filtraciones, bermas, pantallas o drenes al pie.'},
    {k:['filtracion en dique','tubificacion','sifonamiento','boil','manantial al pie'], t:'Filtraciones en diques', d:'Agua que aparece al pie o en el talud del lado protegido; si arrastra suelo (agua turbia) es tubificación y puede romper el dique. Se vigila, se marca y se controla con un anillo de costales alrededor del brote para equilibrar presión, y luego se repara con material y compactación.'},
    {k:['granulometria','limites de atterberg','plasticidad','spt','ensayo de suelos','geotecnia','estudio de suelos'], t:'Ensayos de suelos (geotecnia)', d:'Granulometría (tamaño de partículas), límites de Atterberg (plasticidad de finos), humedad natural, Proctor (compactación) y SPT o penetración para la resistencia. Con ellos se escoge cimentación, material de relleno y taludes. Obras importantes requieren estudio geotécnico.'},
    {k:['cbr','subbase','afirmado','placa huella','pavimento rigido','pavimento flexible'], t:'Estructura de vías', d:'El CBR mide la capacidad de soporte de la subrasante y define los espesores. Vías internas: afirmado o balasto compactado; en pendientes o tramos críticos, placa huella (franjas de concreto para las llantas); pavimento flexible (asfalto) o rígido (concreto) donde el tránsito lo justifica.'},
    {k:['permiso de ocupacion de cauce','ocupacion de cauce','cvc','permiso ambiental','licencia ambiental'], t:'Permisos ambientales de obras', d:'En el Valle del Cauca la autoridad ambiental es la CVC. Las obras que intervienen ríos, quebradas o zanjones (bocatomas, puentes, enrocados, diques sobre el cauce) normalmente requieren permiso de ocupación de cauce; captar agua requiere concesión. Se tramitan antes de iniciar.'},
    {k:['cantidades de obra','medicion de obra','cubicacion','metrado'], t:'Cantidades y medición de obra', d:'Se miden por unidad del ítem: m³ (excavación, relleno, concreto), m² (formaleta, pañete, enchape), ml (tubería, cuneta), kg (acero) y unidad (accesorios). Se toman de planos para presupuestar y en campo para pagar, con actas firmadas por el contratista y el supervisor.'},
    {k:['drenaje de vias','alcantarilla de via','paso de agua en via','descole'], t:'Drenaje de vías internas', d:'El agua se saca de la vía con bombeo transversal, cunetas y alcantarillas en los puntos bajos y cruces de canales. Cada alcantarilla necesita descole (salida protegida hacia un drenaje) para no erosionar ni encharcar el lote vecino.'},
  ];

  // Concepto del glosario: palabra completa (admite plural) y gana la clave más larga,
  // así "eficiencia de riego" no se confunde con "riego" ni "sig" con "siguiente"
  const CLAVES = GLOSARIO.flatMap(g => g.k.map(k => [n(k), g]));
  function buscarConcepto(t){
    const T = ' ' + t + ' ';
    let mejor = null, largo = 0;
    CLAVES.forEach(([k, g]) => { if (k.length > largo && new RegExp(' ' + k.replace(/[-]/g, '\\-') + '(s|es)? ').test(T)) { mejor = g; largo = k.length; } });
    return mejor && Object.assign({largo}, mejor);
  }
  // Concepto por puntaje (para preguntas técnicas sin "qué es"): clave completa 6, palabra en el título 3, en el texto 1
  function conceptoPuntuado(t){
    const T = ' ' + t + ' ', W = palabras(t).map(raiz);
    // Palabras que dicen QUÉ se quiere saber (velocidad, consumo, diseño…): si están en el título, pesan más
    const ASPECTO = ['veloc', 'consu', 'calib', 'rendi', 'segur', 'permi', 'disen', 'parte', 'tipos', 'vida', 'mante', 'equip', 'selec', 'calcu', 'cauda', 'ensay'];
    let mejor = null, top = 0;
    GLOSARIO.forEach(g => {
      const ti = n(g.t), tx = n(g.d);
      let s = g.k.reduce((a, k) => { const kk = n(k); return a + (new RegExp(' ' + kk.replace(/[-]/g, '\\-') + '(s|es)? ').test(T) ? 2 + 2 * kk.split(' ').length : 0); }, 0);
      W.forEach(w => { if (ti.includes(w)) s += ASPECTO.some(a => w.startsWith(a)) ? 8 : 3; else if (tx.includes(w)) s += 1; });
      if (s > top) { top = s; mejor = g; }
    });
    return mejor && top >= 4 ? Object.assign({puntos:top}, mejor) : null;
  }

  // ── Utilidades ──
  const MESL = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const mesEn = t => { const i = MESL.findIndex(m => new RegExp('\\b' + m + '\\b').test(t)); return i >= 0 ? i + 1 : 0; };
  const zonaEn = t => { const m = t.match(/\bzona\s*([12])\b/); return m ? +m[1] : 0; };
  const fn = (nombre) => typeof window[nombre] === 'function' || typeof globalThis[nombre] === 'function';
  const ir = (vista, txt) => `<button type="button" class="iv-ir" data-iv-mod="${vista}">${txt || 'Abrir'} →</button>`;
  const STOP = new Set('que cual cuales cuanto cuanta cuantos cuantas como donde cuando quien quienes por para de del la las el los un una unos unas y o a en es son esta estan hay me mi se lo le les al con sin sobre mas menos muy ya tiene tienen tengo dime dame saber quiero ver favor porfa porfavor puedes podrias sabes hacer hace hizo va van fue ser esto eso este ese esa'.split(' '));
  const palabras = t => t.split(' ').filter(w => w.length > 2 && !STOP.has(w));
  const raiz = w => w.length > 5 ? w.slice(0, w.length > 7 ? 6 : 5) : w;

  // ── Datos del comité ──
  const haciendas = () => [...new Set([...HACS_BASE, ...DB.lotes.map(l => l.h), ...DB.proceso.map(r => r.hac), ...DB.ruta.map(r => r.h),
    ...((typeof ppto2027 === 'function' && ppto2027().suertes) || []).map(s => s.h)])].filter(Boolean);
  function hacEn(t){
    const H = haciendas().map(h => [h, n(h)]).sort((a, b) => b[1].length - a[1].length);
    const f = H.find(([, h]) => (' ' + t + ' ').includes(' ' + h + ' ')) || H.find(([, h]) => h.length > 4 && t.includes(h.replace(/^la /, '')));
    return f ? f[0] : null;
  }
  const todasSuertes = () => {
    const S = new Map(), add = (s, h) => { if (s && h) S.set(h + '|' + s, {s, h}); };
    DB.lotes.forEach(l => add(l.s, l.h)); DB.proceso.forEach(r => add(r.sue, r.hac)); DB.ruta.forEach(r => add(r.s, r.h));
    ((typeof ppto2027 === 'function' && ppto2027().suertes) || []).forEach(x => add(x.s, x.h));
    ((DB.ppto2026 && DB.ppto2026.suertes) || []).forEach(x => add(x.s, typeof hacDeSuerte === 'function' ? hacDeSuerte(x.s) : ''));
    // Las suertes de Riopaila del maestro que no están en el comité (con el nombre de hacienda del maestro)
    if (typeof msFilas === 'function') { const ya = new Set([...S.values()].map(x => x.s)); msFilas().forEach(x => { if (x.emp === 'RIOP' && !ya.has(x.s)) add(x.s, msHacN(x.hac)); }); }
    return [...S.values()];
  };
  function suertesEn(t, hac){
    const S = todasSuertes();
    const full = t.match(/\b(\d{4})\s*-?\s*(\d{3})\b/);
    if (full) return S.filter(x => x.s === `${full[1]}-${full[2]}` && (!hac || x.h === hac));
    if (!/\b(suerte|ste|la|el)\s+\d{1,3}\b|\b\d{3}\b/.test(t)) return [];
    const limpio = t.replace(/\b(zona|semana|sem|top|mes|ano|año|las|los|primeras|primeros)\s+\d+/g, ' ').replace(/\b\d+\s*(ha|has|hectareas|dias|m3|km|m|millones|mm|hp|kva|l s|%)\b/g, ' ').replace(/\b20\d\d\b/g, ' ');
    const nums = [...limpio.matchAll(/\b(\d{1,3})\b/g)].map(m => m[1].padStart(3, '0'));
    if (!nums.length) return [];
    return S.filter(x => nums.includes(x.s.split('-')[1]) && (!hac || x.h === hac));
  }

  function fichaSuerte({s, h}){
    const L = DB.lotes.filter(l => l.s === s && l.h === h), P = DB.proceso.find(r => r.sue === s && r.hac === h);
    const Pa = DB.procesoAnterior && DB.procesoAnterior.items.find(r => r.sue === s && r.hac === h);
    const R = DB.ruta.find(r => r.s === s && r.h === h);
    const Q = ((typeof ppto2027 === 'function' && ppto2027().suertes) || []).find(x => x.s === s && x.h === h);
    const P26 = ((DB.ppto2026 && DB.ppto2026.suertes) || []).find(x => x.s === s);
    const A = typeof agroFilas === 'function' ? agroFilas().filter(x => x.s === s && x.h === h) : [];
    const M = ((DB.maestro && DB.maestro.lotes) || {})[h + '|' + s];
    const S = P && typeof simSuerte === 'function' ? simSuerte(P) : null;
    // Maestro de suertes y nivel freático del pozo más cercano a la suerte
    const MSL = typeof msFilas === 'function' ? msFilas().filter(x => x.s === s) : [], MS = MSL.find(x => n(x.hac).includes(n(h)) || n(h).includes(n(x.hac))) || MSL[0];
    let NF = null;
    if (typeof frCentros === 'function' && typeof MAPA_FREATICO !== 'undefined' && typeof freatico === 'function' && freatico()) {
      const Cn = frCentros()[s], F = freatico(), fe = frFechas(F), u = fe[fe.length - 1], Mf = MAPA_FREATICO;
      if (Cn) { let mejor = null; F.pozos.forEach(p => { const v = frVal(F.lecturas[u][p[0]]); if (v == null) return; const [x, y] = frTM(p[1], p[2]), d = Math.hypot(x - Mf.x0 - Cn.x, y - Mf.y0 - Cn.y); if (!mejor || d < mejor.d) mejor = {p, v, d}; }); if (mejor) NF = {...mejor, u}; }
    }
    const area = (L[0] && L[0].a) || (P && P.area) || (R && R.a) || (Q && Q.a) || (P26 && P26.a) || (MS && MS.area) || 0;
    const z = (L[0] && L[0].z) || (P && P.z) || (Q && Q.z) || (P26 && P26.z) || (MS && +MS.zona) || zonaDe(h);
    const lp = L.find(l => l.e !== 'SEMBRADA') || L[0];
    const dias = lp ? dl(lp) : P ? P.dias : R ? R.d : null;
    const filas = [];
    L.forEach(l => filas.push(`<b>${l.e === 'SEMBRADA' ? '✅ Sembrada' : '⏳ Pendiente de siembra'}</b> · ${esc(cap(l.c))} · <b>${dl(l)} días de lucro</b>${dlMaestro(l) == null ? ' (comité)' : ' (maestro)'} · variedad ${esc(l.v || '—')}`));
    if (P) filas.push(`🚜 En proceso: labor <b>${esc(cap(P.labor))}</b>${P.cont && P.cont !== '—' ? ' · contratista ' + esc(P.cont) : ''}${P.obs ? ` · "${esc(P.obs)}"` : ''}`);
    if (Pa && P && norm(Pa.labor) !== norm(P.labor)) filas.push(`↩️ La semana anterior (${esc(DB.procesoAnterior.semana)}) estaba en ${esc(cap(Pa.labor))}`);
    if (R) filas.push(`🌱 En ruta de siembra · variedad ${esc(R.variedad || '—')} · semillero ${esc(R.semillero || '—')}${R.bandereo ? ` · bandereo ${R.bandereo} m` : ''}${R.cont ? ' · ' + esc(R.cont) : ''}`);
    if (M) filas.push(`📚 Maestro: corte <b>${fechaLarga(M[0]) || '—'}</b> · siembra ${fechaLarga(M[1]) || '—'}`);
    if (P26) filas.push(`📋 Presupuesto 2026: <b>sí</b> · ${f2(P26.a)} ha · mes ${MESES[P26.mes - 1] || '—'}${P26.motivo ? ` · ${esc(P26.motivo)}` : ''}`);
    else if (L.length) filas.push(`📋 Presupuesto 2026: <b>no está</b> en la lista`);
    if (S && S.total) filas.push(`💰 Costo proyectado ${moneyM(S.total)} (${money(S.proy)}/ha) vs ppto ${moneyM(S.pptoTotal)} → ${S.dif >= 0 ? 'ahorro' : 'sobrecosto'} ${money(Math.abs(S.dif))}/ha`);
    A.filter(a => a.fecha || a.obs).forEach(a => filas.push(`🌱 Agronomía: ${a.fecha ? 'siembra real ' + fechaLarga(a.fecha) : 'sin fecha de siembra real'}${a.lucro != null && a.lucro >= 0 ? ` · ${a.lucro} días de lucro real` : ''}${a.obs ? ` · "${esc(a.obs)}"` : ''}`));
    const SS = MS && typeof msSentido === 'function' ? msSentido(MS.s, MS.hac) : null;
    if (SS) filas.push(`➜ Sentido de surco: <b>${msSentidoTxt(SS)}</b> (el agua corre en esa dirección · ${SS.n} flecha${SS.n === 1 ? "" : "s"} en la capa)`);
    // Control de labores (levante de socas): estado de la suerte si está entre las cosechadas recientes
    const LBS = typeof labSuertes === 'function' ? labSuertes().find(o => o.x.s === s && (!MS || o.x.hac === MS.hac)) : null;
    if (LBS) { filas.push(`🚜 Levante (${LBS.x.desdeSiembra ? 'sembrada' : 'cosechada'} ${labF(LBS.x.ultCorte)}, hace ${LBS.dd} d): ${LAB_LABORES.map(Lb => `${Lb.n} <b>${LAB_EST[labEstado(LBS, Lb).e].n.toLowerCase()}</b>`).join(' · ')}${LBS.cierre ? ` · 🔒 <b>cerrada</b> (${esc(LBS.cierre.t.toLowerCase())})` : labTodoHecho(LBS) ? ' · todo realizado pero con algún parcial: espera 🔒 Cerrar' : ''}`);
      // Ficha de labores: roturación (única o 1ra/2da, implemento, contratista) y fertilización (con quién, producto, dosis)
      const r1 = LBS.reg.rotur || {}, r2 = LBS.reg.rotur2 || {}, fe = LBS.reg.fert || {}, como = x => [x.impl, (x.contr || labRep(x).length) ? 'con ' + labContrTxt(x) : '', x.prod, x.dosis].filter(Boolean).map(esc).join(' · ');
      const fr = [r1.unica === 'si' ? `roturación única${como(r1) ? ' · ' + como(r1) : ''}` : como(r1) ? `1ra roturación: ${como(r1)}` : '', r1.unica !== 'si' && como(r2) ? `2da roturación: ${como(r2)}` : '', como(fe) ? `fertilización: ${como(fe)}` : '', LBS.reg.nota && LBS.reg.nota.obs ? `"${esc(LBS.reg.nota.obs)}"` : ''].filter(Boolean);
      if (fr.length) filas.push(`📝 Ficha de labores: ${fr.join(' · ')}`); }
    if (MS) filas.push(`📚 Maestro de suertes: ${[esc(MS.variedad || ''), MS.nCorte != null ? `corte <b>${MS.nCorte}</b>` : '', MS.edad != null ? `${frNum(MS.edad, 1)} meses` : '', msProx(MS) ? `próximo corte <b>${msF(msProx(MS))}</b>` : '', MS.tchPpto ? `TCH ppto ${frNum(MS.tchPpto, 1)}` : '', esc(MS.estado || '')].filter(Boolean).join(' · ')}`);
    if (NF) filas.push(`💧 Nivel freático: pozo ${NF.p[0]} (a ${frNum(NF.d, 0)} m) · <b>${frNum(NF.v)} m</b> (${FR_CLASES[frClase(NF.v)].n.toLowerCase()}) el ${frFecha(NF.u)}`);
    if (Q) filas.push(`📅 Presupuesto 2027: renovación en <b>${MESES[Q.mes - 1] || '—'}</b> · ${esc(Q.vAct || '—')} → ${esc(Q.v1 || '—')}${Q.niv ? ` · nivelación ${Q.niv}` : ''}`);
    return {area, z, dias, L, P, R, Q, M, P26, MS, NF, html:`<div class="iv-ficha"><div class="iv-ficha-t">Suerte <b>${esc(s)}</b> · ${esc(h)} · Z${z} · ${ha(area)}</div>${lista(filas)}
      ${L.length ? `<button type="button" class="iv-ir" data-iv-sue="${esc(s)}" data-iv-hac="${esc(h)}">Ver en el dashboard →</button>` : ''}</div>`};
  }

  function resumenHacienda(h, t){
    const L = DB.lotes.filter(l => l.h === h), sem = L.filter(l => l.e === 'SEMBRADA'), pen = L.filter(l => l.e !== 'SEMBRADA');
    const P = DB.proceso.filter(r => r.hac === h), R = DB.ruta.filter(r => r.h === h);
    const Q = ((typeof ppto2027 === 'function' && ppto2027().suertes) || []).filter(x => x.h === h);
    const it = [];
    if (L.length) it.push(`Comité ${esc(DB.meta.semana)}: <b>${L.length}</b> suertes · <b>${sem.length}</b> sembradas (${ha(sum(sem, l => l.a))}) y <b>${pen.length}</b> pendientes (${ha(sum(pen, l => l.a))})`);
    if (P.length) it.push(`En proceso: ${P.map(r => `${esc(r.sue)} (${esc(cap(r.labor))}${r.cont && r.cont !== '—' ? ', ' + esc(r.cont) : ''})`).join(', ')}`);
    if (R.length) it.push(`En ruta de siembra: ${R.map(r => esc(r.s)).join(', ')}`);
    if (Q.length) it.push(`Presupuesto 2027: ${Q.length} suertes · ${ha(sum(Q, x => x.a))}`);
    if (!it.length) return `No encontré datos de <b>${esc(h)}</b> en el comité ni en el presupuesto 2027.`;
    return `<b>Hacienda ${esc(h)}</b> (zona ${zonaDe(h)})${lista(it)}<button type="button" class="iv-ir" data-iv-hac="${esc(h)}">Ver hacienda en el dashboard →</button>`;
  }

  function totales(z){
    const L = DB.lotes.filter(l => !z || l.z === z), sem = L.filter(l => l.e === 'SEMBRADA'), pen = L.filter(l => l.e !== 'SEMBRADA');
    const hs = sum(sem, l => l.a), pptoZ = pptoAlMes(z).ha;
    const dT = L.length ? Math.round(sum(L, dl) / L.length) : 0, dP = pen.length ? Math.round(sum(pen, dl) / pen.length) : null;
    return `<b>${z ? 'Zona ' + z : 'Resumen'} · ${esc(DB.meta.semana)} (${esc(DB.meta.fecha)})</b>${lista([
      `Sembradas: <b>${ha(hs)}</b> en ${sem.length} suertes (caña ${ha(sum(sem.filter(l => l.c === 'CAÑA'), l => l.a))} · arroz ${ha(sum(sem.filter(l => l.c === 'ARROZ'), l => l.a))})`,
      `Pendientes: <b>${ha(sum(pen, l => l.a))}</b> en ${pen.length} suertes`,
      pptoZ ? `Avance vs presupuesto (${ha(pptoZ)}): <b>${(hs / pptoZ * 100).toFixed(1)}%</b> · faltan ${ha(Math.max(0, pptoZ - hs))}` : '',
      `Días de lucro promedio: <b>${dT}</b> (todas)${dP != null ? ` · <b>${dP}</b> (pendientes)` : ''}`,
      `En proceso: ${DB.proceso.filter(r => !z || r.z === z).length} suertes · en ruta de siembra: ${DB.ruta.filter(r => !z || zonaDe(r.h) === z).length}`,
    ].filter(Boolean))}${ir('aps', 'Ver el dashboard')}`;
  }

  function porLaborTxt(lab){
    const P = DB.proceso.filter(r => !lab || norm(r.labor).includes(norm(lab)));
    if (lab && !P.length) return `Ninguna suerte está hoy en <b>${esc(cap(lab))}</b> (${esc(DB.meta.semana)}).`;
    if (!P.length) return `No hay suertes en proceso en ${esc(DB.meta.semana)}.`;
    const g = {}; P.forEach(r => (g[cap(r.labor)] = g[cap(r.labor)] || []).push(r));
    return `<b>Suertes en proceso · ${esc(DB.meta.semana)}</b>${lista(Object.entries(g).map(([k, v]) => `<b>${esc(k)}</b> (${ha(sum(v, r => r.area))}): ${v.map(r => `${esc(r.sue)} ${esc(r.hac)}${r.cont && r.cont !== '—' ? ' · ' + esc(r.cont) : ''}`).join('; ')}`))}`;
  }
  function comparativoTxt(){
    const A = DB.procesoAnterior; if (!A || !A.items) return 'No tengo la semana anterior cargada.';
    const cambios = DB.proceso.map(r => { const a = A.items.find(x => x.sue === r.sue && x.hac === r.hac); return !a ? `${esc(r.sue)} ${esc(r.hac)}: <b>nueva</b> en ${esc(cap(r.labor))}` : norm(a.labor) !== norm(r.labor) ? `${esc(r.sue)} ${esc(r.hac)}: ${esc(cap(a.labor))} → <b>${esc(cap(r.labor))}</b>` : null; }).filter(Boolean);
    const salieron = A.items.filter(a => !DB.proceso.some(r => r.sue === a.sue && r.hac === a.hac)).map(a => `${esc(a.sue)} ${esc(a.hac)}: salió de proceso (estaba en ${esc(cap(a.labor))})`);
    const todo = [...cambios, ...salieron];
    return `<b>${esc(A.semana)} → ${esc(DB.meta.semana)}</b>${todo.length ? lista(todo) : '<br>Sin cambios de labor entre las dos semanas.'}`;
  }

  // Contratistas: nombres reales (se ignoran "—" y vacíos, que antes coincidían con todo)
  const contratistasTodos = () => [...new Set([...(typeof contratistas === 'function' ? contratistas() : []), ...DB.proceso.map(r => r.cont), ...DB.ruta.map(r => r.cont),
    ...((DB.sim && DB.sim.tarifas) || (typeof simData === 'function' && simData().tarifas) || []).map(t => t.contratista)])].filter(c => c && n(c).length >= 3);
  const tarifas = () => (typeof simData === 'function' ? simData().tarifas : (DB.sim && DB.sim.tarifas)) || [];
  function contratistaEn(t){
    const T = ' ' + t + ' ';
    return contratistasTodos().map(c => [c, n(c)]).sort((a, b) => b[1].length - a[1].length)
      .find(([, c]) => T.includes(' ' + c + ' ') || (c.split(' ')[0].length > 4 && T.includes(' ' + c.split(' ')[0] + ' ')));
  }
  function buscarTarifas(t, cont){
    const ign = new Set('cuanto cuesta vale valor precio tarifa tarifas costo de la el del por en a que y una un con los las pase ha hectarea'.split(' '));
    const pal = t.split(' ').filter(w => w.length > 3 && !ign.has(w) && !(cont && n(cont).includes(w)));
    const T = tarifas().filter(x => (!cont || x.contratista === cont) && (!pal.length || pal.some(w => n(x.desc).includes(w.slice(0, 5)))));
    if (!T.length) return null;
    return `<b>Tarifas${cont ? ' de ' + esc(cont) : ''}</b> (simulador)${lista(T.slice(0, 10).map(x => `${esc(x.desc)} · <b>${money(x.costo)}</b>/${esc(x.unidad)} · ${esc(x.contratista)}`))}${T.length > 10 ? `<small>…y ${T.length - 10} más en el 💰 Simulador.</small>` : ''}${ir('simulador', 'Abrir el simulador')}`;
  }

  // ── Personas: estructura del área + directorios de los protocolos ──
  function gente(){
    const G = [];
    if (typeof estructura === 'function') estructura().personas.forEach(p => { if (p.nombre || p.cargo) G.push({nombre:p.nombre || 'Por asignar', cargo:p.cargo, extra:p.equipo, tel:'', fuente:'Estructura del área'}); });
    if (typeof protocolos === 'function') protocolos().forEach(pr => (pr.directorio || []).forEach(c => { if (c.nombre || c.cargo) G.push({nombre:c.nombre, cargo:c.cargo, extra:'', tel:c.tel || '', fuente:'Directorio · ' + pr.titulo.split('·')[0].trim()}); }));
    return G;
  }
  function personasTxt(t){
    const W = palabras(t).filter(w => !['telefono','celular','numero','contacto','cargo','persona','jefe','coordinador','coordinadora','analista','quien','quienes'].includes(w));
    const quiereTel = tiene(t, 'telefono', 'celular', 'numero', 'contacto', 'llamar');
    const G = gente(); if (!G.length) return null;
    const puntua = p => { const N = n(p.nombre), C = n(p.cargo); let s = 0;
      W.forEach(w => { if ((' ' + N + ' ').includes(' ' + w)) s += 3; else if (C.includes(raiz(w))) s += 2; });
      const z = t.match(/zona\s*([12])/); if (z && C.includes('zona ' + z[1])) s += 3;
      if (tiene(t, 'jefe') && C.includes('jefe')) s += 1; if (tiene(t, 'coordinador', 'coordinadora') && C.includes('coordinador')) s += 1; if (tiene(t, 'analista') && C.includes('analista')) s += 1;
      return s; };
    const minimo = W.some(w => w.length > 3) ? 2 : 1;   // "¿quién es el jefe?" sin más palabras: basta el cargo
    const R = G.map(p => [puntua(p), p]).filter(([s]) => s >= minimo).sort((a, b) => b[0] - a[0]);
    if (!R.length) return null;
    const top = R[0][0], vistos = new Set();
    const lineas = R.filter(([s]) => s >= top - 1).map(([, p]) => p).filter(p => { const k = n(p.nombre + p.cargo); if (vistos.has(k)) return false; vistos.add(k); return true; }).slice(0, 6)
      .map(p => `<b>${esc(p.nombre)}</b> · ${esc(p.cargo || '')}${p.tel ? ` · <a href="tel:${esc(p.tel.replace(/[^\d+]/g, ''))}">📞 ${esc(p.tel)}</a>` : quiereTel ? ' · <i>sin teléfono registrado</i>' : ''}<br><small>${esc(p.fuente)}</small>`);
    return `<b>Personas</b>${lista(lineas)}${quiereTel && !R.some(([, p]) => p.tel) ? '<small>Los teléfonos se agregan en el directorio del protocolo (modo editor).</small><br>' : ''}${ir('estructura', 'Ver la estructura del área')}`;
  }
  function procesosTxt(t){
    if (typeof estructura !== 'function') return null;
    const W = palabras(t).filter(w => !['responsable','encargado','quien','proceso','procesos','cargo'].includes(w));
    const R = (estructura().procesos || []).map(p => [W.filter(w => n(p.especifico + ' ' + p.general).includes(raiz(w))).length, p]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]);
    return R.length ? `<b>Procesos y responsables</b>${lista(R.slice(0, 8).map(([, p]) => `${esc(p.especifico)} → <b>${esc(p.responsable)}</b> <small>(${esc(p.general)})</small>`))}${ir('estructura', 'Ver procesos')}` : null;
  }

  // ── Protocolos y proyectos ──
  function protocoloEn(t){
    if (typeof protocolos !== 'function') return null;
    const W = palabras(t);
    const R = protocolos().map(p => { const k = n(`${p.titulo} ${p.tipo} ${p.activa}`); return [W.filter(w => k.includes(raiz(w))).length + (k.includes('dique') && tiene(t, 'dique', 'rompe', 'ruptura', 'inunda') ? 2 : 0) + (p.datos && tiene(t, '2017', 'hectarea', 'cuantas', 'simulacion', 'afectad', 'invierno', 'invernal') ? 3 : 0), p]; })
      .filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]);
    return R.length ? R[0][1] : null;
  }
  function protocoloTxt(p, t){
    const pasos = String(p.pasos || '').split('\n').filter(s => s.trim()).map(s => { const [a, r] = s.split('|').map(x => x.trim()); return `${esc(a)}${r ? ` <small>(${esc(r)})</small>` : ''}`; });
    const datos = tiene(t, 'dato', 'cifra', 'hectarea', 'area', '2017', 'inund', 'simulacion', 'cuantas', 'afectad');
    const D = String(p.datos || '').split('\n').filter(s => s.includes(':'));
    return `<b>🚨 ${esc(p.titulo)}</b>${p.borrador ? ' <small>(borrador)</small>' : ''}<br><small>Se activa: ${esc(p.activa || '—')}</small>
      ${datos && D.length ? lista(D.map(esc)) : `<ol class="iv-ol">${pasos.map(x => `<li>${x}</li>`).join('')}</ol>`}
      ${p.insumos && !datos ? `<small>Insumos: ${esc(String(p.insumos).split('\n').join(', '))}</small><br>` : ''}
      <button type="button" class="iv-ir" data-iv-pr="${esc(p.id)}">▶ Ver presentación</button>`;
  }
  function proyectoEn(t){
    if (typeof proyectos !== 'function') return null;
    const W = palabras(t).filter(w => !['proyecto','proyectos','obra','obras','ejecutado','ejecutados','costo','costó','inversion','cuanto','estado'].includes(w));
    const R = proyectos().map(p => { const k = n(`${p.nombre} ${p.tipo} ${p.hacienda} ${p.cantidad}`); return [W.filter(w => k.includes(raiz(w))).length, p]; }).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]);
    return R.length ? R[0][1] : null;
  }
  function proyectoTxt(p){
    const ppto = +p.ppto || 0, cost = +p.inversion || 0;
    const D = String(p.datos || '').split('\n').filter(s => s.includes(':')).slice(0, 6);
    return `<b>🏗️ ${esc(p.nombre)}</b> <small>· ${esc(p.tipo)} · ${esc(p.estado || 'Ejecutado')} · ${esc(p.anio || '')}</small>${lista([
      p.descripcion ? esc(p.descripcion) : '',
      ppto ? `Presupuesto: <b>${moneyM(ppto)}</b>` : '', cost ? `Costo / inversión: <b>${moneyM(cost)}</b>${ppto ? ` (${cost - ppto >= 0 ? '+' : '−'}${(Math.abs(cost - ppto) / ppto * 100).toFixed(1)}%)` : ''}` : '',
      ...D.map(esc), p.resultado ? `Resultado: ${esc(p.resultado)}` : ''].filter(Boolean))}
      <button type="button" class="iv-ir" data-iv-proy="${esc(p.id)}">▶ Ver presentación</button>`;
  }

  // ── Presupuesto 2026 (cruce con el comité) ──
  function ppto26Txt(t){
    if (typeof pptoCruce !== 'function' || !(DB.ppto2026 && DB.ppto2026.suertes)) return 'Aún no está cargada la hoja «PPTO 2026».';
    const {filas, fuera} = pptoCruce(), z = zonaEn(t), m = mesEn(t);
    const F = filas.filter(f => (!z || f.z === z) && (!m || f.mes === m));
    const ha_ = e => sum(F.filter(f => !e || f.est === e), f => f.a), tot = ha_() || 1, hoyMes = new Date().getMonth() + 1;
    if (tiene(t, 'fuera')) return `<b>Sembradas fuera del presupuesto 2026</b> (${fuera.length} · ${ha(sum(fuera, l => l.a))})${lista(fuera.slice(0, 15).map(l => `${esc(l.s)} ${esc(l.h)} · ${ha(l.a)}`))}${ir('pptodet', 'Ver detalle')}`;
    if (tiene(t, 'atrasad', 'retrasad', 'vencid', 'demorad')) {
      const A = F.filter(f => f.mes && f.mes < hoyMes && f.est !== 'Sembrada').sort((a, b) => a.mes - b.mes);
      return `<b>Suertes del presupuesto 2026 con el mes ya pasado y sin sembrar</b> (${A.length} · ${ha(sum(A, f => f.a))})${lista(A.slice(0, 15).map(f => `${esc(f.s)} ${esc(f.h)} · ${ha(f.a)} · ${MESES[f.mes - 1]} · ${esc(f.est)}`))}${A.length > 15 ? `<small>…y ${A.length - 15} más.</small><br>` : ''}${ir('pptodet', 'Ver detalle')}`;
    }
    if (tiene(t, 'faltan', 'que falta', 'pendientes', 'sin iniciar', 'por sembrar') && tiene(t, 'cuales', 'que suertes', 'lista', 'listado')) {
      const A = F.filter(f => f.est !== 'Sembrada').sort((a, b) => a.mes - b.mes);
      return `<b>Del presupuesto 2026 faltan ${A.length} suertes (${ha(sum(A, f => f.a))})</b>${lista(A.slice(0, 15).map(f => `${esc(f.s)} ${esc(f.h)} · ${ha(f.a)} · ${MESES[f.mes - 1] || '—'} · ${esc(f.est)}`))}${A.length > 15 ? `<small>…y ${A.length - 15} más.</small><br>` : ''}${ir('pptodet', 'Ver detalle')}`;
    }
    const sem = ha_('Sembrada'), curso = ha_('En proceso') + ha_('En ruta de siembra');
    return `<b>Presupuesto 2026${z ? ' · zona ' + z : ''}${m ? ' · ' + cap(MESL[m - 1]) : ''}</b>${lista([
      `Presupuestado: <b>${ha(tot)}</b> (${F.length} suertes)`,
      `Sembrado: <b>${ha(sem)}</b> · ${(sem / tot * 100).toFixed(1)}%`,
      `En proceso / ruta: ${ha(curso)} · en arroz: ${ha(ha_('En arroz'))}`,
      `Falta: <b>${ha(tot - sem - curso)}</b> · ${((tot - sem - curso) / tot * 100).toFixed(1)}% (sin iniciar ${ha(ha_('Sin iniciar'))})`,
      !m && !z ? `Fuera del presupuesto se sembraron ${ha(sum(fuera, l => l.a))}` : ''].filter(Boolean))}${ir('pptodet', 'Ver detalle')}`;
  }

  function ppto27(t){
    const P = typeof ppto2027 === 'function' ? ppto2027() : null; if (!P || !(P.suertes || []).length) return 'Aún no hay programa 2027 cargado.';
    const mm = mesEn(t), h = hacEn(t), z = zonaEn(t);
    const S = P.suertes.filter(s => (!mm || s.mes === mm) && (!h || s.h === h) && (!z || s.z === z));
    const tot = sum(S, s => s.a);
    return `<b>Presupuesto APS 2027${mm ? ' · ' + cap(MESL[mm - 1]) : ''}${h ? ' · ' + esc(h) : ''}${z ? ' · zona ' + z : ''}</b>${lista([
      `${S.length} suertes · <b>${ha(tot)}</b> (Z1 ${ha(sum(S.filter(s => s.z === 1), s => s.a))} · Z2 ${ha(sum(S.filter(s => s.z === 2), s => s.a))})`,
      typeof pptoHa2027 === 'function' ? `Inversión estimada: <b>${moneyM(tot * pptoHa2027(P))}</b> (${money(pptoHa2027(P))}/ha)` : '',
      mm || h ? S.map(s => `${esc(s.s)} ${esc(s.h)}`).slice(0, 15).join(', ') + (S.length > 15 ? '…' : '') : 'Pregunta por un mes o hacienda, ej. "¿qué se renueva en marzo 2027?"',
    ].filter(Boolean))}${ir('ppto', 'Abrir presupuesto 2027')}`;
  }

  function lucroTxt(t){
    const z = zonaEn(t), h = hacEn(t);
    const L = DB.lotes.filter(l => (!z || l.z === z) && (!h || l.h === h)), pen = L.filter(l => l.e !== 'SEMBRADA'), sem = L.filter(l => l.e === 'SEMBRADA');
    const prom = A => A.length ? Math.round(sum(A, dl) / A.length) : '—';
    return `<b>Días de lucro${z ? ' · zona ' + z : ''}${h ? ' · ' + esc(h) : ''}</b> <small>(según maestro ${esc((DB.maestro && DB.maestro.fecha) || '')})</small>${lista([
      `Promedio todas: <b>${prom(L)} días</b> (${L.length} suertes)`,
      `Pendientes (corte → hoy): <b>${prom(pen)} días</b> (${pen.length})`,
      `Sembradas (corte → siembra): <b>${prom(sem)} días</b> (${sem.length})`,
      `Dato del comité: ${L.length ? Math.round(sum(L, l => l.d) / L.length) : '—'} días`])}
      <small>Pendientes con más días: ${pen.slice().sort((a, b) => dl(b) - dl(a)).slice(0, 4).map(l => `${esc(l.s)} (${dl(l)})`).join(', ') || '—'}</small>`;
  }

  // ── Niveles freáticos, lluvias, maestro de suertes y cosecha vs niveles ──
  const hayMapa = () => typeof MAPA_FREATICO !== 'undefined' && typeof frHaciendas === 'function';
  const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const mesEnTxt = t => { const i = MESES_L.findIndex(m => new RegExp('\\b' + m + '\\b').test(t)); return i >= 0 ? i + 1 : 0; };
  const anioEnTxt = t => { const m = t.match(/\b(20\d\d)\b/); return m ? +m[1] : 0; };
  // Hacienda de la cartografía / maestro mencionada (LA LUISA 1, LAGUNAS…)
  function hacGeoEn(t){
    const K = hayMapa() ? frHaciendas().lista.map(x => x.k) : typeof msFilas === 'function' ? [...new Set(msFilas().map(x => x.hac))] : [];
    const L = K.map(k => [k, n(k)]).sort((a, b) => b[1].length - a[1].length);
    const f = L.find(([, k]) => (' ' + t + ' ').includes(' ' + k + ' ')) || L.find(([, k]) => k.length > 4 && t.includes(k.replace(/ \d+$/, '').replace(/^la /, '')));
    return f ? f[0] : null;
  }
  const hacsDeZona = z => hayMapa() ? new Set(frHaciendas().lista.filter(x => x.z === z).map(x => x.k)) : null;

  function freaticoTxt(t){
    const F = freatico(), fe = frFechas(F), u = fe[fe.length - 1], ant = fe[fe.length - 2], L = F.lecturas[u] || {}, La = ant ? F.lecturas[ant] : {};
    const hg = hacGeoEn(t), z = zonaEn(t), num = (t.match(/pozo\s*(?:no\.?\s*|numero\s*)?(\d{1,3})\b/) || [])[1];
    if (num) {
      const p = F.pozos.find(x => x[0] === +num); if (!p) return `No tengo el pozo ${esc(num)}.`;
      const hist = fe.map(f => ({f, v:frVal(F.lecturas[f][p[0]])})).filter(x => x.v != null), v = frVal(L[p[0]]), va = frVal(La[p[0]]);
      const peor = hist.slice().sort((a, b) => a.v - b.v)[0];
      return `<b>Pozo ${p[0]}</b> · ${esc(p[3])} (sector ${esc(p[4])}, zona ${esc(p[5])})${lista([
        `Lectura del ${frFecha(u)}: <b>${v != null ? (L[p[0]] === 'S' ? 'seco (más de 2 m)' : frNum(v) + ' m · ' + FR_CLASES[frClase(v)].n) : 'sin lectura'}</b>`,
        v != null && va != null ? `Lectura anterior (${frFecha(ant)}): ${frNum(va)} m → el agua ${v < va ? `<b>subió ${frNum(va - v)} m</b>` : v > va ? `bajó ${frNum(v - va)} m` : 'se mantuvo'}` : '',
        hist.length ? `Promedio histórico: ${frNum(sum(hist, x => x.v) / hist.length)} m · ${hist.length} lecturas desde ${frFecha(hist[0].f)}` : '',
        peor ? `Lectura más superficial: ${frNum(peor.v)} m el ${frFecha(peor.f)}` : ''].filter(Boolean))}${ir('freat', 'Ver mapa de isobatas')}`;
    }
    const enHac = p => { if (hg && hayMapa()) return frHaciendas().pozoHac[p[0]] === hg; if (z) return +p[5] === z; return true; };
    const P = F.pozos.filter(enHac).map(p => ({p, v:frVal(L[p[0]]), va:frVal(La[p[0]])})).filter(x => x.v != null);
    if (!P.length) return `No tengo lecturas de pozos${hg ? ' en ' + esc(frNomHac ? frNomHac(hg) : hg) : ''} el ${frFecha(u)}.`;
    const c = [0, 0, 0, 0]; P.forEach(x => c[frClase(x.v)]++);
    const malos = P.filter(x => x.v < 0.5).sort((a, b) => a.v - b.v), prom = sum(P, x => x.v) / P.length;
    const conA = P.filter(x => x.va != null), promA = conA.length ? sum(conA, x => x.va) / conA.length : null;
    const subieron = conA.filter(x => x.v < x.va - 0.2).length;
    const S = hg ? new Set([hg]) : z ? hacsDeZona(z) : null;
    const ll = typeof frLluvia15 === 'function' && hayMapa() ? frLluvia15(u, S) : null;
    // Área por rango (solo para toda el área: con malla gruesa si el mapa aún no se ha calculado)
    let area = '';
    if (hayMapa() && !hg && !z) { try { const R = frResumenRapido(F, u), tt = R.total || 1; area = `Área: ${FR_CLASES.map((k, i) => `${k.n.toLowerCase()} <b>${frNum(R.clases[i] / tt * 100, 1)}%</b>`).join(' · ')}`;
      if (tiene(t, 'suertes', 'cuales suertes', 'que suertes')) { const C = frRes(F, u).suertes.filter(s => s.v < 0.5).sort((a, b) => a.v - b.v);
        return `<b>Suertes en nivel crítico</b> <small>(${frFecha(u)}, promedio de la suerte &lt; 0,5 m)</small>${C.length ? lista(C.slice(0, 15).map(s => `${esc(s.cod)} ${esc(frNomHac(s.h))} · ${frNum(s.ha)} ha · <b>${frNum(s.v)} m</b>`)) + (C.length > 15 ? `<small>… y ${C.length - 15} más</small>` : '') : '<br>Ninguna suerte en nivel crítico 👍'}${ir('freat', 'Ver mapa')}`; }
    } catch (e) {} }
    return `<b>Niveles freáticos${hg ? ' · ' + esc(frNomHac(hg)) : z ? ' · zona ' + z : ''}</b> <small>(lectura del ${frFecha(u)})</small>${lista([
      `${P.length} pozos leídos · promedio <b>${frNum(prom)} m</b> (${FR_CLASES[frClase(prom)].n.toLowerCase()})${promA != null ? ` · anterior ${frNum(promA)} m` : ''}`,
      area,
      ...FR_CLASES.map((k, i) => `${k.n} (${k.r} m): <b>${c[i]}</b> pozos`),
      conA.length ? `Frente a la lectura anterior (${frFecha(ant)}) el agua subió más de 20 cm en ${subieron} pozos` : '',
      ll != null ? `💧 Lluvia de los 15 días previos: <b>${frNum(ll, 0)} mm</b>` : '',
      malos.length ? `Más superficiales: ${malos.slice(0, 6).map(x => `pozo ${x.p[0]} ${esc(x.p[3])} (${frNum(x.v)} m)`).join(', ')}` : ''].filter(Boolean))}
      <small>Pregunta por un pozo ("pozo 49"), una hacienda o "qué suertes están críticas". En el módulo puedes generar el informe de isóbatas.</small>${ir('freat', 'Ver mapa de isobatas')}`;
  }

  // Lluvias: por período (últimos N días, un mes, un año) y por hacienda o zona
  function lluviaTxt(t){
    const L = typeof frLluvias === 'function' && frLluvias();
    if (!L) return `Aún no hay base de lluvias cargada. En <b>💧 Niveles freáticos</b> (modo editor) está el botón <b>💧 Cargar Excel de lluvias</b>, junto a los de cargar el Excel de niveles (también en la fila 💧 Lluvia de los filtros). Lo puede usar quien tenga permiso de editor del panel Niveles freáticos.${ir('freat', 'Abrir niveles freáticos')}`;
    const base = frDia(L.ini), ult = base + frLargoLluvias(L) - 1;
    const hg = hacGeoEn(t), z = zonaEn(t), mes = mesEnTxt(t), anio = anioEnTxt(t);
    let d1, d2, per;
    const nd = (t.match(/ultim[oa]s?\s+(\d{1,3})\s+dias/) || [])[1];
    if (mes) { const a = anio || +frDiaF(ult).slice(0, 4) - (mes > +frDiaF(ult).slice(5, 7) ? 1 : 0); d1 = frDia(`${a}-${String(mes).padStart(2, '0')}-01`); d2 = frDia(mes === 12 ? `${a + 1}-01-01` : `${a}-${String(mes + 1).padStart(2, '0')}-01`); per = `${MESES_L[mes - 1]} de ${a}`; }
    else if (anio) { d1 = frDia(`${anio}-01-01`); d2 = frDia(`${anio + 1}-01-01`); per = `el año ${anio}`; }
    else { const k = nd ? +nd : tiene(t, 'semana') ? 7 : tiene(t, 'mes') ? 30 : 15; d2 = ult + 1; d1 = d2 - k; per = `los últimos ${k} días con datos (hasta el ${frFecha(frDiaF(ult))})`; }
    d1 = Math.max(d1, base); d2 = Math.min(d2, ult + 1);
    if (d2 <= d1) return `No tengo lluvias para ${per}: la base va del ${frFecha(L.ini)} al ${frFecha(frDiaF(ult))}.`;
    const keys = Object.keys(L.hac).filter(k => hg ? k === hg : z ? (hacsDeZona(z) || new Set()).has(k) : true);
    const area = k => hayMapa() ? (frHaciendas().area[k] || 200) : 1;
    const dia = d => { let s = 0, w = 0; keys.forEach(k => { const v = L.hac[k][d - base]; if (v != null) { s += v * area(k); w += area(k); } }); return w ? s / w : null; };
    let tot = 0, nDias = 0, max = null;
    for (let d = d1; d < d2; d++) { const v = dia(d); if (v == null) continue; tot += v; nDias++; if (!max || v > max.v) max = {d, v}; }
    if (!nDias) return `No hay datos de lluvia${hg ? ' en ' + esc(frNomHac(hg)) : ''} para ${per}.`;
    const porHac = !hg ? Object.keys(L.hac).filter(k => !z || keys.includes(k)).map(k => { let s = 0, c = 0; for (let d = d1; d < d2; d++) { const v = L.hac[k][d - base]; if (v != null) { s += v; c++; } } return {k, s, c}; }).filter(x => x.c).sort((a, b) => b.s - a.s) : [];
    return `<b>💧 Lluvia${hg ? ' · ' + esc(frNomHac(hg)) : z ? ' · zona ' + z : ''}</b> <small>(${per})</small>${lista([
      `Acumulado: <b>${frNum(tot, 0)} mm</b> · promedio ${frNum(tot / nDias, 1)} mm/día`,
      max && max.v > 0 ? `Día más lluvioso: <b>${frFecha(frDiaF(max.d))}</b> con ${frNum(max.v, 0)} mm` : 'No llovió en ese período',
      porHac.length > 1 ? `Por hacienda: ${porHac.slice(0, 6).map(x => `${esc(frNomHac(x.k))} ${frNum(x.s, 0)} mm`).join(', ')}` : ''].filter(Boolean))}
      <small>La base de lluvias va del ${frFecha(L.ini)} al ${frFecha(frDiaF(ult))}.</small>${ir('freat', 'Ver con los niveles')}`;
  }

  // Maestro de suertes: resumen, variedades, próximos cortes, número de corte, edad, producción
  function maestroTxt(t){
    const M = typeof maestroSuertes === 'function' && maestroSuertes();
    if (!M) return `Aún no hay maestro de suertes cargado. Se carga en <b>📚 Maestro de suertes</b> (modo editor).${ir('maes', 'Abrir maestro')}`;
    const hg = hacGeoEn(t), z = zonaEn(t), emp = tiene(t, 'castilla') ? 'CAST' : 'RIOP';
    // Hacienda de cada suerte: la de la cartografía (separa La Luisa 1 y 2); si no está, la del maestro
    const C = hayMapa() && typeof frCentros === 'function' ? frCentros() : {}, hacDe = x => C[x.s] ? C[x.s].h : x.hac;
    const T = msFilas().filter(x => x.emp === emp && (!z || +x.zona === z) && (!hg || n(hacDe(x)) === n(hg) || n(hacDe(x)).includes(n(hg))));
    const ha = A => sum(A, x => x.area || 0), pond = (A, k) => { const B = A.filter(x => x[k] != null && x.area); const w = ha(B); return w ? sum(B, x => x[k] * x.area) / w : null; };
    const donde = `${emp === 'CAST' ? 'Castilla' : 'Riopaila'}${hg ? ' · ' + esc(msHacN(hg)) : ''}${z ? ' · zona ' + z : ''}`;
    const pie = `<br><small>Maestro: ${esc(M.archivo)}${M.fecha ? ` (${esc(M.fecha)})` : ''}</small>${ir('maes', 'Abrir maestro de suertes')}`;
    if (!T.length) return `No encontré suertes en el maestro para ${donde}.`;
    if (tiene(t, 'variedad', 'variedades')) {
      const V = {}; T.forEach(x => V[x.variedad || '—'] = (V[x.variedad || '—'] || 0) + (x.area || 0)); const L = Object.entries(V).sort((a, b) => b[1] - a[1]), tt = ha(T);
      return `<b>Variedades · ${donde}</b>${lista(L.slice(0, 10).map(([v, a]) => `${esc(v)}: <b>${frNum(a, 1)} ha</b> (${frNum(a / tt * 100, 1)}%)`))}${L.length > 10 ? `<small>… y ${L.length - 10} más</small>` : ''}${pie}`;
    }
    if (tiene(t, 'proximo corte', 'proximos cortes', 'se corta', 'se cortan', 'cortar', 'por cosechar', 'a cosechar', 'cosechar', 'programacion de corte')) {
      const hoy = new Date(), mes = mesEnTxt(t);
      const meses = mes ? [`${anioEnTxt(t) || (mes < hoy.getMonth() + 1 ? hoy.getFullYear() + 1 : hoy.getFullYear())}-${String(mes).padStart(2, '0')}`] : [0, 1].map(i => { const d = new Date(hoy.getFullYear(), hoy.getMonth() + i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; });
      return `<b>Próximos cortes · ${donde}</b>` + meses.map(m => { const A = T.filter(x => msProx(x).slice(0, 7) === m).sort((a, b) => msProx(a).localeCompare(msProx(b)));
        return `<br><b>${MESES_L[+m.slice(5) - 1]} ${m.slice(0, 4)}</b>: ${A.length} suertes · ${frNum(ha(A), 1)} ha · ${frNum(sum(A, x => x.tonEst || 0), 0)} t estimadas${lista(A.slice(0, 8).map(x => `${esc(x.s)} ${esc(msHacN(x.hac))} · ${frNum(x.area)} ha · ${msF(msProx(x))} · corte ${x.nCorte ?? '—'}`))}${A.length > 8 ? `<small>… y ${A.length - 8} más</small>` : ''}`; }).join('') + pie;
    }
    if (tiene(t, 'numero de corte', 'cortes', 'renovar', 'renovacion', 'candidat', 'soca')) {
      const C = {}; T.forEach(x => { const k = x.nCorte == null ? '—' : x.nCorte >= 8 ? '8+' : x.nCorte; C[k] = (C[k] || 0) + (x.area || 0); });
      const viejas = T.filter(x => x.nCorte >= 8).sort((a, b) => b.nCorte - a.nCorte);
      return `<b>Número de corte · ${donde}</b>${lista([`Corte promedio: <b>${frNum(pond(T, 'nCorte'), 1)}</b>`, Object.entries(C).sort((a, b) => parseInt(a[0]) - parseInt(b[0])).map(([k, a]) => `corte ${k}: ${frNum(a, 0)} ha`).join(' · '),
        `Con 8 cortes o más (candidatas a renovación): <b>${viejas.length} suertes · ${frNum(ha(viejas), 1)} ha</b>`])}${lista(viejas.slice(0, 8).map(x => `${esc(x.s)} ${esc(msHacN(x.hac))} · corte <b>${x.nCorte}</b> · ${frNum(x.area)} ha · ${esc(x.variedad || '—')}`))}${pie}`;
    }
    if (tiene(t, 'edad', 'vieja', 'joven', 'meses')) {
      const pasadas = T.filter(x => x.edad != null && x.edadStd && x.edad >= x.edadStd).sort((a, b) => b.edad - a.edad);
      return `<b>Edad de las suertes · ${donde}</b>${lista([`Edad promedio: <b>${frNum(pond(T, 'edad'), 1)} meses</b>`, `Ya cumplieron la edad estándar de corte: <b>${pasadas.length} suertes · ${frNum(ha(pasadas), 1)} ha</b>`])}${lista(pasadas.slice(0, 8).map(x => `${esc(x.s)} ${esc(msHacN(x.hac))} · ${frNum(x.edad, 1)} meses (estándar ${frNum(x.edadStd, 1)}) · próximo corte ${msF(msProx(x))}`))}${pie}`;
    }
    if (tiene(t, 'tch', 'toneladas', 'produccion', 'productividad', 'aforo')) {
      return `<b>Producción · ${donde}</b>${lista([`TCH presupuesto: <b>${frNum(pond(T, 'tchPpto'), 1)}</b> · TCH aforo: <b>${frNum(pond(T, 'tchAforo'), 1)}</b>`,
        `Toneladas estimadas: <b>${frNum(sum(T, x => x.tonEst || 0), 0)}</b> · presupuesto ${frNum(sum(T, x => x.tonPpto || 0), 0)}`])}${pie}`;
    }
    const H = {}; T.forEach(x => H[x.hac] = (H[x.hac] || 0) + (x.area || 0));
    return `<b>Maestro de suertes · ${donde}</b>${lista([`<b>${T.length}</b> suertes · <b>${frNum(ha(T), 1)} ha</b> netas`, `${new Set(T.map(x => x.variedad)).size} variedades · edad promedio ${frNum(pond(T, 'edad'), 1)} meses · corte promedio ${frNum(pond(T, 'nCorte'), 1)}`,
      `TCH presupuesto ${frNum(pond(T, 'tchPpto'), 1)} · ${frNum(sum(T, x => x.tonEst || 0), 0)} t estimadas`, !hg ? `Haciendas: ${Object.entries(H).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([h, a]) => `${esc(msHacN(h))} ${frNum(a, 0)} ha`).join(', ')}` : ''].filter(Boolean))}
      <small>Pregunta por variedades, próximos cortes ("¿qué se corta en noviembre?"), número de cortes, edad o TCH.</small>${pie}`;
  }

  // Cosecha vs niveles freáticos (sustento de afectación)
  function cosechaNFTxt(){
    const A = typeof frCosechaAnalisis === 'function' && hayMapa() ? frCosechaAnalisis() : null;
    if (!A) return `Para el análisis de cosecha vs niveles se carga el Excel de suertes cosechadas en <b>💧 Niveles freáticos → 🌾 Cosecha vs niveles</b>.${ir('nfcos', 'Abrir cosecha vs niveles')}`;
    const R = A.resumen, r5 = R.find(x => x.c === 5), r1 = R.find(x => x.c === 1), pct = k => A.total.n ? k.n / A.total.n * 100 : 0;
    return `<b>Cosecha vs niveles freáticos</b> <small>(${esc(frCosecha().archivo)})</small>${lista([`${A.total.n} suertes evaluadas · ${frNum(A.total.ha, 1)} ha`,
      ...R.map(k => `Criterio ${k.c} (${k.r}): <b>${k.n}</b> suertes (${frNum(pct(k), 1)}%)${k.nivel != null ? ` · nivel ${frNum(k.nivel)} m` : ''}${k.lluvia != null ? ` · lluvia ${frNum(k.lluvia, 0)} mm` : ''}${k.tch ? ` · TCH ${frNum(k.tch, 1)}` : ''}`),
      r5.tch && r1.tch ? `Las suertes con afectación alta produjeron ${frNum(Math.abs(1 - r5.tch / r1.tch) * 100, 1)}% ${r5.tch < r1.tch ? 'menos' : 'más'} TCH que las sin afectación` : ''].filter(Boolean))}${ir('nfcos', 'Ver análisis e informe')}`;
  }

  // ── Cómo usar la plataforma (sin datos privados ni el enlace de editor) ──
  const COMO = [
    {k:['buscar lote','buscar suerte en el comite','buscador de lotes','buscar en detalle lotes','detalle lotes','buscador del comite','filtrar lotes'], r:'En el <b>Dashboard del comité</b>, el cuadro <b>Detalle lotes · Comité APS</b> tiene un <b>🔎 buscador</b> justo debajo del título: escribe la suerte (ej. <b>3501</b>), la hacienda (<b>riopaila</b>), el cultivo (<b>caña</b>/<b>arroz</b>), el estado (<b>sembrada</b>/<b>pendiente</b>), la zona (<b>z1</b>) o el presupuesto (<b>ppto no</b>). Puedes combinar palabras (ej. <b>normandia pendiente</b>) y no importan tildes ni mayúsculas. Se suma a los botones <b>Todas / Sembradas / Pendientes</b>, cuyos conteos se ajustan a la búsqueda, y la etiqueta muestra «X de Y lotes».'},
    {k:['promedio de dias','promedio dias de lucro','dias despues de cosecha','promedio despues de cosecha','orden de las suertes','ordenar por dias','mayor a menor'], r:'En <b>🚜 Control labores campo</b> las suertes salen ordenadas por <b>días después de cosecha de mayor a menor</b> (el selector de orden permite menor a mayor, orden del Excel, hacienda o área). Cada recuadro de labor muestra el <b>⏱ promedio de días después de cosecha</b> de las pendientes (a hoy) y de las realizadas (al ejecutar), y la columna «Días después de cosecha» trae el promedio de la lista. El promedio <b>no cuenta</b> las suertes con fecha de corte de 2025 en el maestro, porque salen con días muy altos; esas suertes van <b>al final de la lista</b>, resaltadas en <b>azul pastel</b>. En <b>📋 Realizado y pendiente</b> también se ordena de mayor a menor y cada labor trae su promedio.'},
    {k:['usuario','usuarios','contraseña','clave','acceso','externo','restringir','solo un panel','paneles que puede ver','vence','vencimiento','inhabilitar','deshabilitar','valido hasta','entrar a la pagina','iniciar sesion','cerrar sesion'], r:'La página pide <b>usuario y contraseña</b>. Si no tienes, pídeselo al administrador del área. Para salir, botón <b>🔒</b> arriba junto a Inicio. El administrador crea los usuarios en <b>🔐 Usuarios y accesos</b> (perfiles <b>👁 Ver</b>, <b>🧩 Editor por panel</b> —solo edita los módulos que se le marquen— o <b>✏️ Editor</b> de todo) y luego <b>🚀 Publicar</b>. Con <b>Paneles que puede ver</b> se limita a qué partes entra (ej. alguien externo solo al Maestro de suertes: entra directo ahí y no ve la portada, el buscador ni el Inge). Con <b>Válido hasta</b> se pone una fecha límite: a la medianoche de ese día el usuario deja de funcionar y a quien lo tenga abierto se le cierra la sesión; el usuario nuevo puede entrar 1–2 minutos después (si no, recargar con Ctrl+F5). Los usuarios se publican <b>solo desde el PC del administrador</b> (http://localhost:8080 con el servidor prendido): si se crean en la página en línea quedan «sin publicar · solo desde el PC» y no sale el botón 🚀 Publicar.'},
    {k:['publicar','publico','subir cambios','que vean','no encontre servidor','servidor.ps1','enviar cambios','no puedo publicar','otro equipo','publicar desde otro pc','que a todos se actualice','publicador','contraseña al publicar'], r:'Se edita en <b>modo editor</b> y luego <b>🚀 Publicar</b>. En 1–2 minutos los ven todos y las pestañas abiertas se actualizan solas. Con el <b>publicador en línea</b> activo, cualquier usuario con perfil editor o editor por panel publica <b>desde su propio equipo</b>: toca <b>🚀 Publicar</b> (arriba, junto a su nombre), escribe <b>su contraseña</b> y listo; solo se suben los paneles que tiene asignados y, si otra persona publicó al mismo tiempo, se conservan los cambios de ambos (p. ej. labores de suertes distintas). Sin el publicador en línea solo publica el <b>PC del administrador</b> (servidor.ps1): si editas desde <b>otro equipo</b> y al publicar sale «No encontré servidor.ps1», toca <b>📤 Enviar mis cambios al administrador</b> (arriba en la ventana de publicar, o el botón 📤 Enviar cambios de la barra); se descarga un archivo que le mandas por correo o Teams, él lo carga en 🔐 Usuarios y accesos → 📥 Recibir cambios y publica.'},
    {k:['agregar suerte','agrego una suerte','nueva suerte','añadir suerte'], r:'En modo editor: <b>✏️ Editar → ➕ Agregar suerte</b>. Se escribe el sector-suerte (ej. 3113070) y hacienda, zona, área, cultivo, variedad y días se llenan solos desde el maestro de suertes.'},
    {k:['importar','excel semanal','actualizar comite','cargar comite','semana nueva'], r:'En modo editor: <b>✏️ Editar → 📥 Importar Excel semanal</b>, se elige el .xlsm del comité y luego <b>🚀 Publicar</b>. Trae lotes, ruta, labores, costos y la hoja PPTO 2026.'},
    {k:['maestro','cargar maestro'], r:'El <b>maestro de suertes</b> tiene su módulo <b>📚 Maestro de suertes</b> en la portada: allí se carga con <b>📥 Cargar Excel del maestro</b> o <b>🔄 Traer el último de la carpeta</b> (COMITE APS\\MAESTRO) y luego <b>🚀 Publicar</b>. Muestra áreas, variedades, edades, cortes, próximos cortes, mapa y la ficha de cada suerte. Con él se calculan los días de lucro (sembradas: corte → siembra; pendientes: corte → hoy) y se llena «Agregar suerte».'},
    {k:['capas','vias','vía','carretera','reservorio','reservorios','canales','canal','drenaje secundario','red hidrica','rios','quebradas','cuerpos de agua'], r:'En <b>📚 Maestro de suertes</b>, debajo de los botones del mapa está la barra <b>Capas</b>: ríos y quebradas, cuerpos de agua (reservorios y lagos, con su nombre), canales de riego y drenaje (rojo continuo), drenaje secundario (turquesa punteado), vías (negro discontinuo) y sentido de surco. Cada una se prende o apaga con un toque; los nombres aparecen al acercarse. En <b>💧 Niveles freáticos</b>, la casilla «Red hídrica» muestra ríos, canales, drenaje secundario y reservorios.'},
    {k:['sentido de surco','direccion de surco','surco','surcos','hacia donde corre el agua','drenaje de la suerte'], r:'En <b>📚 Maestro de suertes</b>, el mapa trae la capa <b>➜ Sentido de surco</b> (Direccion_de_Surco.shp): flechas que muestran hacia dónde corre el agua en cada suerte. El botón la muestra u oculta. Al pasar sobre una suerte o abrir su ficha sale el sentido (ej. ↘ hacia el sureste). También se lo puedes preguntar al Inge con el código de la suerte.'},
    {k:['pantalla completa','agrandar mapa','mapa grande','salir de pantalla completa'], r:'En <b>📚 Maestro de suertes</b>, el botón <b>⛶ Pantalla completa</b> del mapa lo pone a toda la pantalla (con todas sus herramientas: capas, fondo, medir, mi ubicación). Para volver: <b>✕ Salir</b>, la tecla <b>Esc</b> o el botón atrás del celular. El botón <b>⤢</b> vuelve a encuadrar todo el mapa.'},
    {k:['fondo','satelite','satelital','google earth','imagen satelital','municipios','mapa de fondo'], r:'En <b>📚 Maestro de suertes</b>, en la barra del mapa están los botones de <b>Fondo</b> (viene en Satélite): <b>🛰 Satélite</b> (imagen como Google Earth, con nombres de municipios y lugares) o <b>🗺 Mapa</b> (carreteras, municipios y ríos). Las suertes se ven semitransparentes encima. La elección se recuerda en ese navegador; <b>Sin fondo</b> es lo más liviano para datos móviles.'},
    {k:['norte','donde queda el norte','rosa de los vientos','orientacion del mapa'], r:'Los mapas empiezan con el <b>norte arriba</b>: en la esquina superior derecha del mapa del maestro está la brújula con la <b>N</b> (punta roja hacia el norte). Si giras el mapa, la brújula gira con él y siempre señala el norte; tócala (o el botón <b>🧭 N</b>) para volver a dejar el norte arriba.'},
    {k:['girar el mapa','girar mapa','rotar el mapa','rotar mapa','voltear el mapa','como google earth','google earth','girar','rotar'], r:'En el mapa de <b>📚 Maestro de suertes</b> puedes <b>girarlo como en Google Earth</b>: con los botones <b>⟲</b> y <b>⟳</b> (15° cada toque); con el mouse, <b>Shift + arrastrar</b> o arrastrar con el <b>clic derecho</b>; en el celular, <b>girando dos dedos</b> sobre el mapa (al mismo tiempo puedes acercar o alejar). La brújula de la esquina muestra dónde queda el norte; tócala o toca <b>🧭 N</b> para volver al norte arriba (si lo dejas casi derecho, se endereza solo). El fondo satelital, las suertes, las capas y las medidas giran juntos y los nombres se siguen leyendo derechos.'},
    {k:['mi ubicacion','ubicacion','donde estoy','gps','en que suerte estoy','localizar'], r:'En <b>📚 Maestro de suertes</b>, botón <b>📍 Mi ubicación</b> del mapa: con el GPS del celular (o del equipo) pone un punto azul donde estás, con su círculo de precisión, con una flecha y un abanico hacia donde estás mirando (brújula del celular; si no hay brújula, hacia donde te mueves) y «🧭 mirando al…»; el mapa te sigue mientras te mueves (● Siguiéndote); si arrastras el mapa deja de seguirte y <b>⌖ Centrar</b> vuelve a seguirte. Dice en qué suerte estás (y el sentido de surco, con <b>Ver ficha</b>); fuera de las fincas te muestra igual sobre el fondo satelital y dice cuál es la suerte más cercana y a qué distancia. El navegador pide permiso la primera vez. La ubicación no se guarda ni se publica. Otro toque al botón lo apaga.'},
    {k:['medir','mido','mide','medicion','medir area','medir distancia','longitud','distancia','trazar','dibujar','figura','regla'], r:'En <b>📚 Maestro de suertes</b>, sobre el mapa: <b>📏 Distancia</b> traza una línea tocando puntos y da el largo en m o km; <b>⬛ Área / figura</b> dibuja un polígono y da el área en ha, m² y el perímetro (se cierra tocando el primer punto, con <b>✔ Terminar</b> o con la tecla <b>Esc</b> o <b>Enter</b>; otro <b>Esc</b> sale de medir). <b>↶</b> (o Ctrl+Z / Retroceso) quita el último punto y <b>🗑</b> borra todo. Arrastrar mueve el mapa sin marcar. Las medidas no se guardan al recargar.'},
    {k:['descargar base','descargo la base','descargar la base','base de datos de niveles','historico de niveles','descargar niveles','excel de niveles','historico freatico'], r:'En <b>💧 Niveles freáticos</b>, junto a los botones de carga, <b>⬇ Descargar base de datos (Excel)</b>: baja todas las lecturas históricas (hoja larga, tabla por pozo y lista de pozos). Lo puede usar cualquier usuario.'},
    {k:['enviar cambios','recibir cambios','editor por panel','editar desde otro equipo'], r:'Quien tiene perfil <b>🧩 Editor por panel</b> (o editor en otro equipo) edita su módulo y pulsa <b>📤 Enviar cambios</b>: se genera un archivo .json que le hace llegar al administrador. El administrador lo aplica en <b>🔐 Usuarios y accesos → 📥 Recibir cambios</b> y luego <b>🚀 Publicar</b>.'},
    {k:['descargar','excel','exportar'], r:'En el dashboard, botón <b>📊 Excel</b>: descarga el resumen con los filtros que tengas puestos. En <b>💧 Niveles freáticos</b> está <b>⬇ Descargar base de datos (Excel)</b> con todo el histórico de lecturas, y el informe de cosecha vs niveles se exporta a <b>📊 PowerPoint</b>.'},
    {k:['filtro','filtrar'], r:'En la barra superior del dashboard hay filtros por zona, hacienda, cultivo, estado, presupuesto y días de lucro. <b>✕ Limpiar</b> los quita.'},
    {k:['presentacion','diapositiva'], r:'En <b>Proyectos ejecutados</b> y <b>Protocolos de emergencia</b>, cada tarjeta tiene <b>▶ Ver presentación</b>: se pasa con las flechas, deslizando en el celular, y Esc para cerrar.'},
    {k:['% vs presupuesto','porcentaje vs presupuesto','avance vs presupuesto','presupuesto acumulado'], r:'El recuadro <b>% vs Presupuesto</b> compara las hectáreas sembradas con el <b>presupuesto 2026 acumulado de enero hasta el mes actual</b> (suma del presupuesto mensual de las dos zonas). Al cambiar de mes se actualiza solo; si se fija una fecha a mano 📌, usa el mes de esa fecha.'},
    {k:['ver detalle','cruce','presupuesto vs'], r:'En el dashboard, recuadro <b>% vs Presupuesto → 🔎 Ver detalle</b>: cruza la hoja PPTO 2026 con lo sembrado y en proceso (qué se hizo y qué falta, por mes y por suerte).'},
    {k:['buscar','buscador'], r:'Arriba está el <b>buscador del portal</b>: temas, personas, procesos, haciendas y suertes.'},
    {k:['editar protocolo','directorio','telefono','cambiar nombre'], r:'En modo editor, en <b>Protocolos de emergencia</b> se abre la tarjeta y se editan pasos, insumos, mapas y el <b>directorio</b> (nombre, cargo, teléfono); luego 🚀 Publicar.'},
    {k:['proyecto nuevo','agregar proyecto'], r:'En modo editor, <b>Proyectos ejecutados → + Nuevo proyecto</b>: nombre, tipo, hacienda, presupuesto, costo, cifras, problema, solución y costos. La presentación se arma sola.'},
    {k:['lecturas de pozos','niveles freaticos','actualizar lecturas','isobatas','mapa de isobatas'], r:'En <b>💧 Niveles freáticos</b>: el Excel de lecturas va siempre en <b>Documentos\\SIG\\LECTURA NIVEL FREATICO</b>. En modo editor, al abrir el módulo se carga solo el último Excel de esa carpeta (o con <b>📥 Cargar último Excel de la carpeta</b>; también <b>📂 Elegir Excel…</b> para uno de otra parte) y luego <b>🚀 Publicar</b>. Las fechas mal escritas se corrigen solas y se listan en «Revisión del Excel». Debajo del plano está <b>📄 Generar informe de isóbatas</b>: arma el informe de la lectura elegida (mapa, áreas, análisis, pozos críticos y conclusiones), se puede corregir y se imprime o guarda en PDF.'},
    {k:['filtrar niveles','comparar','comparo','compara lecturas','comparativo','comparar lecturas','por zona','por hacienda'], r:'En <b>💧 Niveles freáticos</b> hay filtros de <b>zona, hacienda, año y mes</b> (se pueden marcar varios). Con <b>📊 Comparar lecturas</b> eliges de 2 a 6 lecturas (o «Mismo mes cada año») y sale el comparativo con tabla, gráfico, mapas y haciendas, y el botón <b>📄 Generar informe comparativo</b>.'},
    {k:['filtro por edad en el maestro','filtro por edad','como filtro por edad','edad en el maestro','filtro de edad','filtrar por edad','buscar por edad','suertes por edad','edad de la caña','rango de edad','suertes de 10 a 12 meses'], r:'En <b>📚 Maestro de suertes</b>, en la fila de filtros está <b>Edad (m)</b>: escribe la edad <b>desde</b> y/o <b>hasta</b> en meses (por ejemplo de 10 a 12) y la tabla, los totales y el mapa quedan solo con las suertes de esa edad (la edad de hoy). Se combina con zona, hacienda, uso, estado y variedad; «✕ Quitar filtros» lo borra.'},
    {k:['maestro de suertes','cargar el maestro','actualizar maestro','maestro digital'], r:'En la portada, <b>📚 Maestro de suertes</b>: el maestro en versión digital (áreas, variedades, edades, número de corte, próximos cortes, mapa y ficha de cada suerte). En modo editor: <b>📥 Cargar Excel del maestro</b> o <b>🔄 Traer el último de la carpeta</b> (Documentos\\COMITE APS\\MAESTRO) y luego <b>🚀 Publicar</b>. Ese maestro alimenta los días de lucro y «Agregar suerte».'},
    {k:['lluvia','lluvias','precipitacion','cargar lluvias'], r:'En <b>💧 Niveles freáticos</b>, modo editor: <b>📥 Cargar lluvias</b> (Reporte de lluvias o Ponderado de Precipitaciones). Se calcula la lluvia de los 15 días previos a cada lectura por hacienda y zona, se muestra junto a los niveles y entra en los informes.'},
    {k:['cosecha','cosechadas','sustento','afectacion','tch','powerpoint','ppt'], r:'En <b>💧 Niveles freáticos → 🌾 Cosecha vs niveles</b> cargas el Excel de suertes cosechadas. A cada suerte se le asigna su pozo de influencia, se promedia el nivel antes del corte y se califica 5 / 3 / 1 (menos de 0,8 m / 0,8–1,2 / 1,2 m o más). Por defecto cada fecha de corte se lleva al <b>mismo día del año anterior</b> (15 oct 2026 → 15 oct 2025). Cruza el nivel freático antes del corte, la <b>lluvia</b> de la hacienda frente a lo normal y el <b>tipo de suelo</b> (zona agroecológica del maestro), y da la justificación de cada suerte. Si trae TCH compara la producción. Genera el <b>📄 informe de sustento</b> y lo exporta a <b>📊 PowerPoint</b> con gráficas, mapa y casos críticos.'},
    {k:['informe','informe de isobatas','generar informe'], r:'En <b>💧 Niveles freáticos</b>, elige la lectura y pulsa <b>📄 Generar informe de isóbatas</b> (debajo del plano). Sale el informe con objetivo, metodología, mapa, tabla de áreas por condición, análisis automático, comparación con la lectura anterior, pozos críticos y conclusiones. Las lluvias y observaciones de campo se escriben ahí mismo; luego <b>🖨 Imprimir / Guardar PDF</b>. El mapa de isobatas (IDW) se calcula solo en la página y se puede <b>⬇ Descargar</b> como imagen.'},
    {k:['control de labores','labores de levante','programar roturacion','programar parcial','varios contratistas','repartir','reparto','dos contratistas','parcial por contratista','tardias','tardia','tardios','mas de 60 dias','60 dias','dato tardio','suertes criticas','mas criticas','tardias por hacienda','roturacion parcial','area parcial','parcial','hectareas parciales','programar fertilizacion','programo','programar','alerta de despaje','marcar labor','marco','marcar hecha','ficha de labores','anotar contratista','anotar fertilizacion','anotar roturacion','roturacion unica','subsolador o triple','producto de fertilizacion','mezcla','realizadas','ver todas','que suertes tienen roturacion','que suertes tienen fertilizacion','indicadores de labores','graficos de labores','contratista','contratistas','subesca','area realizada','control labores campo','agregar suerte','suerte nueva','cosechada hace poco','agregar suertes','programacion semanal','programar la semana','enviar suerte','listado semanal','plan semanal','plantilla','no se rotura','corte 1'], r:'Tarjeta <b>🚜 Control labores campo</b> del portal (o el botón 🚜 Labores del dashboard del Comité APS). La base es el Excel <b>«Maestro Suertes y labores pendientes»</b>, hoja <b>Hoja1 (2)</b> (carpeta Documentos › OPERACIONES CAMPO - LEVANTE): una fila por suerte pendiente de levante y a la derecha las columnas <b>1ra</b> y <b>2da</b> (roturación) y <b>abono</b> (fertilización): <b>S</b> = la tiene (hecha), <b>N</b> = no la tiene (pendiente), vacía = <b>sin dato</b> (se confirma en la ficha). En modo editor, al abrir el panel, al recargar la página o al volver a la pestaña, revisa solo si el Excel de la carpeta se guardó de nuevo y lo trae; también se carga con los íconos de arriba a la derecha: <b>🔄</b> trae el último de la carpeta y <b>📂</b> carga un Excel (<b>⬇️</b> descarga el listado en Excel); se cruza con el maestro (hacienda, variedad, corte) y también salen las cosechadas según el maestro que el Excel aún no trae. Pasando el mouse sobre el título se ve de qué archivo salen los datos. En cada suerte, el botón <b>📝 Ficha</b> (o tocar el número de la suerte) abre la ficha de labores: primero ¿única roturación? (Sí, No o <b>No se rotura</b>: las suertes en <b>corte 1 (plantilla)</b> quedan solas como «No se rotura», y se puede cambiar) y luego ¿tiene roturación? (sí: <b>Subesca</b> o <b>Triple</b>; no: 1ra y 2da con contratista, implemento —<b>Convencional, Subesca, Triple</b> u «Otro…»— y fecha) y ¿tiene fertilización? ¿con quién? ¿qué producto o mezcla? y dosis. El contratista se elige de la lista (<b>Bienes y Maquinaria, Riocas, Camaro, Galvil, Agromorales</b>) u «Otro…» para escribirlo. Cuando la labor ya está hecha pregunta el <b>área realizada</b>: Total (área del maestro) o Parcial (trae la «parcial (ha)» del Excel y se puede cambiar). El botón <b>📊 Indicadores</b> (junto a los filtros) abre gráficos: % realizado por labor, área realizada vs pendiente, participación por contratista, implemento, productos de fertilización y área pendiente por hacienda (con los filtros de zona, hacienda y búsqueda). En la tabla, «Pendiente» incluye las vencidas y «Días después de cosecha» son los días desde el corte (o la siembra). Lo de la ficha manda sobre el Excel y sale en el 📊 Excel de descarga. En la tabla (modo editor) la vista general muestra en cada labor solo el estado (Realizada / Pendiente / Programada); al elegir una labor (botones de arriba) la columna «Marcar» trae dos botones: <b>Programada</b> (la programa con la fecha de hoy) y <b>Ejecutada</b> (la da por hecha hoy); el activo se pinta (azul programada, verde ejecutada) y la raya roja indica pendiente; tocar el activo lo quita y otras fechas se ponen en la ficha. Para armar la <b>programación semanal</b>: en la tabla (modo editor) cada suerte tiene el botón <b>📤 Enviar</b> (manda la labor elegida arriba o la primera pendiente; tocar otra vez manda la siguiente) y el botón <b>📅 Programación semanal</b> (junto a Indicadores) abre la lista de la semana, con ◀ ▶ para cambiar de semana: ahí se asigna labor, día, contratista, implemento o producto, área y observación, la lista va separada en <b>Roturación</b> y <b>Fertilización</b> y, dentro de cada una, <b>por contratista</b> con sus totales (en la tabla general hay también un filtro de <b>Implemento</b> —Convencional, Subesca, Triple o sin implemento anotado—: junto con «Pendientes» muestra lo que falta por cada implemento, estén o no en la programación (si la ficha no tiene implemento anotado se toma el de la labor: 1ra roturación Convencional, 2da Triple, roturación única Subesca; al marcar la 1ra como realizada con Convencional, la 2da queda pendiente con Triple, también en las plantillas); en la programación hay botones para ver solo una y filtros por contratista, hacienda, zona, día, estado —solo pendientes o solo realizadas— y un buscador de suerte; el Excel y la impresión salen con los mismos filtros); al enviar trae por defecto el contratista, implemento o producto que ya tenga la ficha (editable); cada fila tiene el botón <b>Pendiente</b>, que al tocarlo cambia a <b>✓ Realizada</b> (queda hecha en la ficha); el botón <b>Tardías +60 d</b> deja solo las suertes con labores pendientes y más de 60 días después de cosecha (el dato ya llega tarde para roturar o fertilizar; con una labor elegida arriba mira solo esa) y con ⬇️ se descargan en Excel (en 📊 Indicadores hay tortas de <b>pendientes tardías vs a tiempo</b> por labor: 1ra roturación, 2da roturación y fertilización; las <b>tardías por hacienda</b> en barras por labor, y la lista de <b>suertes más críticas</b>, las de más días después de cosecha con lo que les falta); si una labor la hicieron <b>varios contratistas</b> (por ejemplo una parte con Riocas y otra con Camaro), en la ficha 📝 de la labor ya realizada toca <b>👥 La hicieron varios contratistas: repartir el área</b> y escribe las hectáreas de cada uno, la fecha y el implemento con que hizo su parte (en fertilización, el producto o mezcla) (➕ Otro contratista, 🗑 para quitar); la suma es el área realizada (parcial si no llega al área de la suerte) y los indicadores reparten las hectáreas entre ellos; en la tabla general, una labor <b>realizada parcial</b> muestra debajo de «Realizada» las hectáreas hechas (la columna Área sigue con el área de la suerte); el <b>área</b> de cada fila se elige <b>Total</b> (toda la suerte) o <b>Parcial</b> (escribes las hectáreas que se van a hacer, por ejemplo roturar 5 ha de una suerte de 12), y en la ficha 📝 de una labor sin hacer aparece «Área a programar: Total / Parcial»; se quita con 🗑 y se descarga en ⬇️ Excel o 🖨 Imprimir con la misma separación. Para <b>agregar una suerte</b> (por ejemplo, una cosechada hace poco que el Excel aún no trae), en modo editor está el botón <b>➕ Suerte</b>: a mano (al escribir el código trae solo del maestro la fecha del último corte, el área, hacienda, variedad y corte; luego pregunta primero si la roturación es única y después si tiene 1ra, 2da y fertilización) o <b>📂 desde un Excel</b> con SUERTE y fecha de corte (agrega solo las que no están, sin reemplazar el Excel principal). Salen con la etiqueta «agregada», se quitan desde su ficha y se ocultan solas cuando el Excel principal ya las trae. Al tocar un recuadro de arriba (1ra roturación, 2da, fertilización…) el listado muestra <b>todas</b> las suertes de esa labor, realizadas y pendientes, en el orden del Excel; con los botoncitos <b>Todas / Realizadas / Pendientes / Vencidas / Sin dato</b> se filtra; «⚡ En bloque» (modo editor) está plegado debajo de los filtros, y bajo cada estado se ve lo que dice la casilla del Excel (S o N). Las labores que sigue son 1ra roturación, 2da roturación y fertilización (despaje y reencalle ya no se siguen en el panel); se programan; las ventanas se cambian en Parámetros. En modo editor cada labor se marca hecha con ✓ Hoy en la tabla; las fechas programada y hecha se ponen en la ficha 📝, o en bloque para las suertes filtradas; luego 🚀 Publicar. Las suertes que van a renovación no entran. <b>Despaje:</b> la columna Despaje trae en cada suerte el botón «Sin despajar» → toca para dejarla <b>🍂 Despajada</b>; el filtro <b>Despaje</b> (junto a Hacienda) muestra solo las despajadas o solo las sin despajar.'},
    {k:['indicador rapido','indicador flash','avance por labor','cuanto falta de cada labor','indicador de la derecha','dona de avance'], r:'En <b>🚜 Control labores campo</b>, a la derecha de los filtros aparece un <b>indicador rápido</b> al elegir una labor (1ra roturación, 2da roturación o fertilización; con «Todas» queda en blanco, el general está en 📊 Indicadores): muestra la <b>dona de avance (%)</b>, las <b>hectáreas pendientes</b> (con suertes y vencidas; tócalas para filtrar la tabla) y las <b>realizadas</b>. Respeta los filtros de zona y hacienda.'},
    {k:['filtro por labor en realizado','filtrar por labor en realizado','buscar en realizado','buscador de realizado','filtro de labor en realizado','buscador en realizado','realizado y pendiente','que se realizo','que se hizo','lo realizado','reporte de labores','informe de labores','labores realizadas','todo lo realizado'], r:'En <b>🚜 Control labores campo</b> el botón <b>📋 Realizado y pendiente</b> (junto a 📊 Indicadores) muestra cada labor de cada suerte, también las cerradas: fecha en que se hizo, días después de cosecha al ejecutarla, si fue <b>oportuna o tardía</b>, condición del suelo, contratista, implemento o producto y hectáreas; y lo pendiente, a tiempo o vencido. Arriba, por labor, los botones «oportunas / tardías / a tiempo / vencidas» filtran la tabla; también hay filtros de <b>labor</b> (Roturación toda, 1ra, 2da, Única o Fertilización), estado, hacienda, zona y rango de fechas, un <b>buscador</b> (suerte, hacienda, contratista o implemento) y <b>⬇️ Excel</b> descarga lo filtrado.'},
    {k:['real vs presupuesto','versus','comparativo de costos','comparar costos','comparar con el presupuesto','costos con el presupuesto','costo con el presupuesto','costos con el','comparo los costos','comparar los costos','costo contra presupuesto'], r:'En <b>💰 Costos y simulador › ⚖️ Real vs presupuesto</b> (solo en el PC de Ingeniería Agrícola) se compara, por suerte o por hacienda, el costo real de <b>adecuación</b> y de <b>preparación</b> por hectárea con el presupuesto 2026. Verde ▼ = por debajo, rojo ▲ = por encima. Puedes incluir o no el arroz y cambiar al presupuesto general del simulador.'},
    {k:['costos de levante','costos de aps','costo de adecuacion','costos de adecuacion','costo de preparacion por suerte','adecuacion y preparacion','costo real','costos reales','reporte de planillas','reporte planilla','actualizar costos','cuanto ha costado cada suerte','costo por suerte segun planillas'], r:'En <b>💰 Costos y simulador</b> (solo en el PC de Ingeniería Agrícola) hay cuatro botones: <b>🧮 Simulador</b>, <b>🚜 Costos de Levante</b>, <b>🌱 Costos de APS</b> y <b>⚖️ Real vs presupuesto</b>. Los costos salen del reporte de planillas de <b>Documentos › LIQUIDACIONES › Reporte planilla</b>; el Excel <b>REPORTE DE PROGRAMACION</b>, hoja <b>Labores</b>, dice en la columna A si cada código es <b>APS</b> o <b>LEV</b> (los que no estén marcados no cuentan). Guarda el Excel y el panel se actualiza solo al abrirlo, o toca <b>🔄 Actualizar costos</b>. En APS el costo sale separado, por suerte y por hectárea: <b>🚧 Adecuación</b> (códigos 100) y <b>🌱 Preparación</b> (códigos 200 en adelante). En Levante cuenta lo confirmado después de la última cosecha. Toca una suerte para ver el detalle. No incluye el valor del fertilizante.'},
    {k:['publicar automaticamente','publicacion automatica','publica solo','se publica solo','que se publique solo','publicar sin tocar el boton'], r:'En <b>🔐 Usuarios y accesos</b> (desde el PC del administrador) marca <b>🚀 Publica solo</b> en el usuario y publica. Desde ahí, lo que esa persona edite en su celular o PC se sube solo: más o menos <b>1 minuto</b> después del último cambio, o al salir de la página. Entre una publicación y otra pasan unos 6 minutos. Si no hay internet, se guarda y se reintenta. Solo pide confirmar con <b>🚀 Publicar</b> si se desmarcan labores que ya estaban hechas.'},
    {k:['no me deja publicar','no encontre servidor','pide servidor','servidor.ps1','sesion vencida','publicar desde el celular'], r:'Si al tocar <b>🚀 Publicar</b> desde el celular u otro PC pide usuario y contraseña, es porque tu <b>sesión se venció</b> en ese equipo: escríbelos ahí mismo y toca <b>Entrar y publicar</b>. Tus cambios no se pierden y no necesitas ningún servidor. Si todavía menciona <b>servidor.ps1</b>, recarga la página para tomar la última versión.'},
    {k:['se perdieron cambios','desaparecieron labores','no estan los cambios de wilmer','aviso labores sin hacer al publicar','quedarian sin hacer'], r:'Si al tocar <b>🚀 Publicar</b> sale el aviso <b>«quedarían SIN HACER … labores»</b>, es un seguro: lo que vas a publicar desmarca labores que ya están publicadas como hechas. Si no las desmarcaste tú, toca <b>Cancelar</b> y recarga la página. Si fuiste tú (reabriste una suerte), acepta.'},
    {k:['no se actualiza con el ultimo archivo','como actualizo la caña ingresada','como actualizo la cana ingresada','no actualiza el excel','no se actualiza con el ultimo archivo','no encontre la hoja de labores','cargar caña ingresada','cargar cana ingresada','que excel de caña esta usando','actualizar caña ingresada'], r:'En <b>🚜 Control labores campo</b>, debajo del título, dice <b>🌾</b> con el nombre del último Excel de caña ingresada que usa el panel. Desde el PC de Ingeniería Agrícola se actualiza solo al abrir el panel; si no, toca <b>🔄</b> (trae de la carpeta el de labores pendientes y el de caña ingresada) o <b>📂</b> y elige el Excel: reconoce cualquiera de los dos. Después toca <b>🚀 Publicar</b> para que lo vean todos.'},
    {k:['cambiar varias suertes en la programacion','varias suertes en la programacion','seleccionar varias en la programacion','asignar contratista a varias suertes','mismo contratista en la programacion','contratista a varias','varias al tiempo en la programacion'], r:'En <b>🚜 Control labores → 📅 Programación semanal</b>, modo editor, marca las suertes con la <b>casilla</b> de la izquierda (o <b>Ctrl + clic</b>; <b>Shift + clic</b> toma todas las de en medio; la casilla del contratista las marca todas). Abajo sale una barra para poner a todas el mismo <b>contratista</b>, <b>día</b>, <b>implemento</b> o <b>producto</b>, o marcarlas <b>Realizada</b> o <b>Pendiente</b>. Si cambias uno de esos datos en una seleccionada, también cambia en las demás. <b>✕</b> o Esc quita la selección. Luego 🚀 Publicar.'},
    {k:['ordenar la ruta','organizar la ruta','orden de las labores','ordenar la programacion','organizar la programacion','mover suerte en la programacion','arrastrar suerte','deslizar suerte','cambiar el orden de la programacion','ordeno la ruta','organizo la ruta','ordeno la programacion'], r:'En <b>🚜 Control labores → 📅 Programación semanal</b>, modo editor, agarra una suerte por los puntos <b>⠿</b> y arrástrala hacia arriba o hacia abajo; la línea azul muestra dónde va a quedar. Se ordena dentro de cada contratista, y el <b>Excel</b> y la <b>impresión</b> salen en ese mismo orden. Si no la mueves, van primero las que tienen <b>más días después de cosecha</b>; <b>↺ Ordenar por días de cosecha</b> borra el orden puesto a mano de ese contratista y vuelve a ese. Luego 🚀 Publicar.'},
    {k:['programacion por primera roturacion','primera y segunda roturacion en la programacion','1ra y 2da en la programacion','separo primera y segunda','separo primera y segunda roturacion','separo la primera y la segunda roturacion','separo 1ra y 2da','separar la primera y la segunda','programacion por segunda roturacion','separar primera y segunda roturacion','programacion 1ra roturacion','programacion 2da roturacion','filtrar la programacion por primera','filtrar la programacion por segunda','separar 1ra y 2da','programacion de primera y segunda'], r:'En <b>🚜 Control labores → 📅 Programación semanal</b>, toca arriba <b>🚜 1ra roturación</b> o <b>🚜 2da roturación</b>: la lista, el <b>Excel</b> y la <b>impresión</b> quedan solo con esa labor. <b>🚜 Roturación</b> muestra las dos juntas.'},
    {k:['excel de la programacion','descargar la programacion','excel por contratista','hoja por contratista','descargo la programacion','programacion en excel'], r:'En <b>🚜 Control labores → 📅 Programación semanal</b>, toca <b>⬇️ Excel</b>: baja una hoja por cada contratista y labor (por ejemplo <b>Riocas Roturación</b>, <b>Riocas Fertilización</b>, <b>Agromorales Roturación</b>) y al final una de <b>Resumen</b>. Sale con los filtros y el orden de ruta que tengas puestos.'},
    {k:['olvide poner el implemento','se me olvida el implemento','implemento por defecto','implemento estandar','programacion sin implemento','implemento de la segunda roturacion en la programacion','que implemento sale si no lo pongo'], r:'En la <b>📅 Programación semanal</b>, si no eliges implemento sale el estándar de la labor: <b>1ra roturación = Convencional</b>, <b>2da roturación = Triple</b> y <b>roturación única = Subesca</b>. Lo puedes cambiar en la misma fila. El <b>Excel</b> y la <b>impresión</b> salen igual, y al marcarla <b>Realizada</b> queda ese implemento en la ficha.'},
    {k:['filtro la programacion por implemento','filtrar la programacion por implemento','filtrar la programacion por dias','filtro la programacion por dias','programacion por implemento','filtro la programacion','filtrar la programacion','filtro por implemento','filtrar por implemento','programadas con triple','programado con triple','programacion por implemento','programacion con subesca','programacion por dias despues de cosecha','programacion por edad','filtros de la programacion semanal'], r:'En <b>🚜 Control labores campo → 📅 Programación semanal</b> puedes filtrar por <b>implemento</b> (Convencional, Subesca o Triple) y por <b>días después de cosecha</b> (0 a 30, 31 a 45, 46 a 60, o más de 30, 45 o 60 días, contados a hoy). Cada opción muestra cuántas suertes tiene, se combinan con contratista, hacienda, zona y día, y el <b>Excel</b> y la <b>impresión</b> salen con lo filtrado. <b>✕ Quitar filtros</b> los borra todos.'},
    {k:['dispositivos abiertos','dispositivos','en que dispositivos','desde que dispositivo','cerrar dispositivo','cerrar dispositivos','cerrar sesion de otro','cerrar sesion a un usuario','sesiones abiertas','quien esta conectado','donde esta abierto'], r:'En <b>🔐 Usuarios y accesos</b>, debajo de cada usuario, el administrador ve en qué <b>dispositivos</b> tiene abierta la página (celular o PC, navegador, cuándo entró y la última vez que se usó). Con <b>✕ Cerrar</b> saca ese dispositivo en 1 o 2 minutos, y con <b>⏏ Cerrar los de todos los demás</b> saca a todos menos los suyos. La persona puede volver a entrar con su contraseña; para que no entre más hay que cambiarle la clave o quitarle el acceso y 🚀 Publicar.'},
    {k:['publicar usuario','publicar usuarios','usuario sin publicar','no sale publicar usuario','crear usuario en linea','no me deja publicar el usuario'], r:'Los <b>usuarios</b> (🔐 Usuarios y accesos) se publican <b>solo desde el PC del administrador</b> (http://localhost:8080 con el servidor prendido): créalo allá y dale 🚀 Publicar. Si lo creas en la página en línea queda solo en ese navegador, marcado «sin publicar · solo desde el PC», y no sale el botón de publicar.'},
    {k:['caña ingresada','cana ingresada','bascula','báscula','suertes cosechadas','cosechadas dia a dia','informe diario de caña','fecha termina','en cosecha','suertes nuevas en proceso','actualizar dias despues de cosecha'], r:'En <b>🚜 Control labores campo</b> las suertes que se van cosechando entran solas desde el Excel diario de <b>caña ingresada</b> (báscula) de la carpeta <b>Documentos › OPERACIONES CAMPO - LEVANTE › Caña ingresada</b>: en modo editor, al abrir el panel (o con 🔄) toma el Excel más reciente de esa carpeta, hoja SUERTES. Cada suerte que no esté en el control entra como <b>suerte en proceso</b>, lista para asignarle labores y contratistas, con la etiqueta <b>🌾 cosechada</b> o <b>🌾 en cosecha</b> (estado I del Excel). La fecha de corte es la columna <b>FECHA TERMINA</b> (BB) y con ella se actualizan los <b>días después de cosecha</b>, también de las suertes que ya estaban en el control (si traía otra fecha de la misma cosecha, se cambia y se conserva lo anotado). Si la fecha viene con año 2025 se toma como 2026. Además, si una suerte del control tiene una fecha de corte de hace más de 200 días (la del corte anterior) y el <b>maestro</b> trae un corte reciente, se toma la del maestro, conservando lo anotado. Luego 🚀 Publicar.'},
    {k:['fertirrio en labores','marcar fertirrio','filtro fertirrio','suertes con fertirrio','suertes sin fertirrio','cuales tienen fertirrio','cuales no tienen fertirrio','boton de fertirrio'], r:'En <b>🚜 Control labores campo</b>, con <b>🌱 Fertilización</b> elegida, debajo del botón de despaje sale el de <b>💧 fertirrío</b>. En modo editor, cada toque lo cambia: el primero marca <b>Con fertirrío</b>, el segundo <b>Sin fertirrío</b> y el tercero lo deja sin marcar. Arriba, el filtro <b>Fertirrío</b> muestra las que <b>tienen</b>, las que <b>no</b> y las que están <b>sin marcar</b>, con su cuenta. Solo informa: no cambia la fertilización pendiente. Luego 🚀 Publicar.'},
    {k:['despaje','despajada','despajadas','sin despajar','marcar despajada','filtro despaje','suertes despajadas'], r:'En <b>🚜 Control labores campo</b> la tabla tiene la columna <b>Despaje</b>: en modo editor cada suerte trae el botón «Sin despajar»; al tocarlo queda <b>🍂 Despajada</b> (con la fecha de hoy) y tocándolo otra vez se quita. Arriba, junto a Hacienda, el filtro <b>Despaje</b> deja ver solo las <b>despajadas</b> o solo las <b>sin despajar</b> (con su cuenta); el total de suertes en proceso no cambia. Luego 🚀 Publicar.'},
    {k:['pendiente o atrasada','que es atrasada','que significa atrasada','de donde sale pendiente','estado de las labores','vencida','fuera de la ventana'], r:'En <b>🚜 Control labores</b> el estado de cada labor lo calcula el panel: <b>Realizada</b> si está marcada hecha (o S en el Excel); <b>Programada</b> si tiene fecha programada que aún no llega; <b>Atrasada</b> (naranja) si la fecha programada ya pasó sin marcarla hecha; <b>Pendiente</b> si no está hecha ni programada, y si además ya pasó su ventana de días después de cosecha (1ra roturación 15–30, fertilización 25–45, 2da roturación 30–50) sale debajo, en pequeño, <b>atrasada</b>; <b>No aplica</b> en la 2da cuando la roturación es única o en plantillas que no se roturan.'},
    {k:['en cosecha','sin ninguna labor','cosechadas hace 7 dias','solo cosechadas','cosechadas mas en cosecha','suertes cosechandose','filtro cosecha','area en cosecha'], r:'En <b>🚜 Control labores</b>, arriba de los recuadros, están los botones <b>🌾 Cosechadas + en cosecha</b> (todas), <b>✅ Solo cosechadas</b> (ya terminaron de cosecharse) <b>🚛 Solo en cosecha</b> (las que el Excel de caña ingresada muestra cosechándose todavía) y <b>⏳ Cosechadas +7 días sin ninguna labor</b> (terminaron de cosecharse hace 7 días o más y no tienen ni 1ra, ni 2da roturación, ni fertilización realizada). Cada botón dice cuántas suertes y hectáreas en proceso tiene, y al tocarlo cambian los recuadros de 1ra, 2da y fertilización, los botones y la tabla.'},
    {k:['saludo del encabezado','por que me saluda','cambiar el nombre del saludo'], r:'Arriba, junto al logo, el portal saluda a quien entró: <b>Buen día</b>, <b>Buenas tardes</b> o <b>Buenas noches</b> según la hora, con el primer nombre que tiene su usuario. Si el nombre no es el correcto, lo cambia el administrador.'},
    {k:['ruta por mes','programa por mes','que suertes van para este mes','suertes para fertilizar este mes','suertes para el proximo mes','informe de ruta mensual','ruta mensual de fertilizacion'], r:'En <b>🚜 Control labores</b>, junto a 📊 Indicadores, el botón <b>🗓️ Ruta por mes</b> abre el informe de las suertes que deben quedar con la <b>fertilización terminada</b>: en el <b>mes actual</b> van las de <b>más de 45 días</b> después de cosecha y en el <b>mes siguiente</b> las de <b>0 a 45</b> (también las que se están cosechando). Cada mes muestra hectáreas, cuántas están listas, a cuáles les falta roturación y el dato por zona. Se filtra por mes, hacienda, zona o situación, y se descarga con ⬇️ Excel o 🖨 Imprimir (PDF). Las que tienen fecha de corte de 2025 salen aparte hasta corregir la fecha con el último maestro.'},
    {k:['filtro por edad en labores','filtrar labores por edad','suertes de 0 a 30 dias','suertes de 30 a 45 dias','suertes de 45 a 60 dias','edad despues de cosecha','borrar filtros de labores','quitar filtros de labores'], r:'En <b>🚜 Control labores</b>, en la fila de filtros de la tabla, <b>Edad</b> deja ver las suertes por días después de cosecha: 0 a 30, 0 a 40, 30 a 45, 45 a 60 o más de 60 (tardías). Se combina con Zona, Hacienda, Despaje y los demás. Cada filtro prendido tiene su <b>✕</b> para quitarlo, y <b>🧹 Borrar filtros</b> los quita todos de una vez.'},
    {k:['listas para fertilizar y roturar','dos filtros a la vez','fertilizar y roturar al mismo tiempo','seleccionar varios botones'], r:'En <b>🚜 Control labores</b> se pueden prender a la vez <b>🌱 Listas para fertilizar</b> y <b>🚜 Listas para roturar</b>: los recuadros muestran solo lo que está listo de cada labor y la tabla junta las dos listas. También se combinan con <b>✅ Solo cosechadas</b> o <b>⏳ Cosechadas +7 días sin ninguna labor</b>. Tocar otra vez un botón lo apaga; <b>✕ Borrar</b>, al final de esa fila, los quita todos de una.'},
    {k:['listas para roturar','suertes listas para roturar','que suertes puedo roturar','roturar cosechadas','filtro roturacion cosechadas'], r:'En <b>🚜 Control labores</b>, arriba de los recuadros, toca <b>🚜 Listas para roturar</b>: muestra solo las suertes <b>completamente cosechadas y despajadas</b> que tienen pendiente alguna roturación (1ra, 2da o única); las que todavía se están cosechando no salen. Si la 1ra ya está hecha, se toma como despajada. Los recuadros de 1ra y 2da quedan solo con esas hectáreas y el de Fertilización sigue con todo lo suyo. Al lado dice cuántas esperan despaje (<b>🍂 sin despajar</b>): apenas las marques despajadas en la tabla, entran solas a la lista. Para volver a ver todo, toca <b>🌾 Cosechadas + en cosecha</b>.'},
    {k:['listas para fertilizar','suertes listas para fertilizar','fertilizar con roturacion completa','que suertes puedo fertilizar','filtro fertilizacion roturacion'], r:'En <b>🚜 Control labores</b>, arriba de los recuadros, toca <b>🌱 Listas para fertilizar</b>: muestra solo las suertes ya cosechadas, pendientes de fertilizar y con la <b>roturación completa</b> (1ra y 2da hechas, la única hecha, o las que no se roturan, como las plantillas). El recuadro de Fertilización queda solo con esas hectáreas; los de 1ra y 2da roturación siguen con todo lo suyo. Para volver a ver todo, toca <b>🌾 Cosechadas + en cosecha</b>.'},
    {k:['seleccionar varias suertes','varias suertes a la vez','control clic','ctrl','seleccion multiple','mismas labores varias suertes','mismo contratista varias suertes'], r:'En <b>🚜 Control labores</b>, en modo editor, se pueden seleccionar varias suertes como en Excel: <b>Ctrl + clic</b> en una fila la agrega o la quita (queda en azul) y <b>Shift + clic</b> selecciona todas las de en medio. Abajo sale una barra con <b>📝 Ficha para todas</b> (lo que anotes —contratista, implemento, producto, fechas, Sí/No— queda igual en todas), <b>📤 Enviar todas</b> a la programación y ✕ para quitar la selección (o Esc). Además, tocar <b>Programada</b> o <b>Ejecutada</b> en una suerte seleccionada lo aplica a todas las seleccionadas. Luego 🚀 Publicar.'},
    {k:['roturacion completa','ya tiene roturacion','falta roturacion','fertilizacion con roturacion','suertes roturadas programacion'], r:'En <b>📅 Programación semanal</b> (Control labores), cada suerte de <b>Fertilización</b> muestra debajo del nombre <b>🚜 Roturación completa</b> (verde) o <b>Falta roturación</b> (naranja), con el detalle «1ra rot. ✓ · 2da rot. ✗» (✓ hecha, ✗ falta, — no aplica). Pasando el mouse se ve el estado de cada una. Arriba está el filtro <b>Roturación: todas / completa / falta</b> para ver solo esas.'},
    {k:['informe de fechas de labores','fechas de labores','historial de fechas de labores','informe de labores realizadas aps','cuando se realizaron las labores'], r:'En el <b>📊 Dashboard del Comité APS</b>, en <b>Semana actual · detalle por labor</b>, el botón <b>📅 Fechas de labores</b> abre el historial: una fila por suerte con la fecha en que se terminó la descepada, nivelación, subsuelo, rastra, pulida y surcada, y cuántos días pasaron entre la primera y la última. Arriba salen las hectáreas realizadas por labor. Se filtra por mes, hacienda, zona o labor, y se descarga con ⬇️ Excel o 🖨 Imprimir. En modo editor las fechas se escriben ahí mismo, también las de labores anteriores, y luego <b>🚀 Publicar</b>. El historial no se borra al cambiar de semana.'},
    {k:['fecha realizada','fecha de la labor','fecha de cada labor','cuando se hizo la labor','fecha descepada','fecha surcada','fecha pulida','fecha nivelacion','historial de labores aps'], r:'En el <b>📊 Dashboard del Comité APS</b>, en <b>Semana actual · detalle por labor</b>, cada suerte tiene la columna <b>Fecha realizada</b>: en modo editor se escoge la fecha en que se terminó esa labor (descepada, pulida, surcada, nivelación…) y queda en verde; debajo, en pequeño, salen las fechas de las otras labores ya anotadas en esa suerte. Se guarda aparte de la ruta semanal, así que no se pierde al cargar la ruta nueva. Para borrarla, se deja vacía. Luego 🚀 Publicar.'},
    {k:['reabrir suerte','volver a abrir','abrir suerte cerrada','reabrir una suerte','suerte cerrada por error','desbloquear suerte'], r:'En <b>🚜 Control labores</b> (modo editor) una suerte cerrada se reabre con <b>🔓 Reabrir</b>: en la tabla con el botón «🔒 Cerradas», en la ficha 📝 de la suerte, o en <b>📋 Realizado y pendiente</b> junto al número de la suerte (busca la suerte y toca «🔒 Reabrir»). Vuelve a quedar en proceso y suma en el área en proceso; luego 🚀 Publicar.'},
    {k:['columna roturacion','estado de roturacion','ya se roturo','antes de fertilizar','roturar primero','como va la roturacion','estado de la 1ra','labor anterior'], r:'En <b>🚜 Control labores</b>, al elegir arriba <b>🌱 Fertilización</b> la tabla trae la columna <b>Roturación</b>: en cada suerte dice si ya se roturó o falta (<b>1ra ✓ / 1ra pendiente</b>, <b>2da ✓ / 2da pendiente</b>, <b>Única ✓</b> con su implemento, <b>Única pendiente</b> o <b>No se rotura</b>), en verde lo hecho y en rojo lo que falta, porque para fertilizar primero se rotura. Al elegir <b>2da roturación</b> la columna «1ra roturación» dice si la 1ra ya está hecha.'},
    {k:['varios contratistas','reparto','repartir','fecha de cada contratista','fecha por contratista','dos contratistas','parcial por contratista'], r:'En la ficha 📝, cuando una labor la hicieron varios contratistas, toca <b>👥 La hicieron varios contratistas: repartir el área</b>: cada fila lleva contratista (incluido <b>Propio</b>), hectáreas y <b>la fecha en que hizo su parte</b>. La labor queda realizada en la <b>última fecha</b> (la que completa el área) y con esa se mide si fue oportuna o tardía. El Excel ⬇️ trae en la hoja «Contratistas» una fila por contratista con su fecha y hectáreas.'},
    {k:['friable','humedo','condicion del suelo','evaluacion del suelo','suelo friable','suelo humedo','oportuna','oportunidad de la labor','labor tardia','tardia u oportuna'], r:'En la ficha 📝 de cada suerte (🚜 Control labores campo), cada labor (1ra y 2da roturación o roturación única, y fertilización) tiene la <b>condición del suelo</b>: <b>🟫 Friable</b> o <b>💧 Húmedo</b> (tocar otra vez para quitar). Al anotar la fecha en que se hizo, la ficha dice si fue <b>✓ oportuna</b> o <b>⏰ tardía</b>: compara los días después de cosecha al ejecutarla (fecha realizada − fecha de corte) con el fin de la ventana de esa labor en ⚙️ Parámetros (1ra 15–30, 2da 30–50, fertilización 25–45 días). El Excel ⬇️ trae por labor: días después de cosecha al ejecutar, oportunidad y condición del suelo.'},
    {k:['cerrar suerte','cerrar una suerte','cierro','cierra una suerte','cerrar la suerte','suerte cerrada','suertes cerradas','cerradas','area en proceso','en proceso','reabrir suerte','cierre de suerte','dejar de sumar'], r:'En <b>🚜 Control labores campo</b> una suerte <b>se cierra sola</b> cuando la 1ra y 2da roturación y la <b>fertilización</b> están realizadas en el <b>100 % del área</b>: deja de sumar en «suertes en proceso · ha» (arriba de la tabla, en 📊 Indicadores y en la tarjeta del portal). Si alguna labor quedó <b>parcial</b> y ya no se va a completar, en modo editor aparece <b>🔒 Cerrar</b> en la fila (o en la ficha 📝, sección «Cierre de la suerte»). Las cerradas se ven con el botón <b>🔒 Cerradas</b> y se reabren con <b>🔓 Reabrir</b>. Luego dale 🚀 Publicar.'},
    {k:['excel de labores','descargar labores','respaldo de labores','restaurar labores','copia de labores','si falla la pagina','base de datos de labores','exportar labores'], r:'En <b>🚜 Control labores campo</b>, el botón <b>⬇️</b> descarga un Excel con <b>toda</b> la información: hoja <b>Labores</b> (cada suerte con fecha de corte, días, estado de cada labor, fechas programada y realizada, total o parcial, hectáreas realizadas y pendientes, contratistas, implemento, producto y dosis, observaciones), <b>Contratistas</b> (una fila por suerte, labor y contratista con sus hectáreas), <b>Programación semanal</b> (todas las semanas), <b>Parámetros</b> y <b>Respaldo</b>. Si la página falla o se pierden datos, en modo editor toca <b>📂</b> y carga ese mismo Excel: el panel queda exactamente como estaba (luego 🚀 Publicar). No modifiques la hoja «Respaldo».'},
    {k:['presentacion','power point','powerpoint','diapositivas','descargar presentacion','presentacion del comite','presentacion de labores','pptx'], r:'Toca <b>📽️ Presentación</b>: en el <b>Comité APS</b> está arriba, junto a Excel; en <b>🚜 Control labores</b>, junto a Evaluaciones. Se arma sola con los datos y filtros de ese momento. Puedes corregir los textos y las tablas ahí mismo, quitar diapositivas, verla con <b>▶ Presentar</b> y bajarla con <b>⬇️ Descargar PowerPoint</b>, con textos, tablas y gráficos editables.'},
    {k:['evaluaciones','evaluacion de abono','calibracion','calibrar abonadora','calibracion de equipos','desviacion por surco','formato de abono','evaluacion de calibracion','nueva evaluacion','cargar evaluaciones'], r:'En <b>🚜 Control labores</b>, botón <b>🧪 Evaluaciones</b> (junto a Abono): las calibraciones de los equipos de fertilización granulada. En modo editor toca <b>➕ Nueva evaluación</b> y escribe la suerte, el encalle (2x1, 4x1 o plantilla) y los kg de cada salida: calcula solo la <b>desviación por surco</b> y los <b>kg/ha</b> reales frente a la dosis. <b>Cumple</b> si la desviación promedio de cada surco es <b>menor al 12 %</b>. También puedes <b>📥 Cargar Excel</b> con el formato de abono (una hoja por evaluación), descargarlo e imprimirlo. Luego 🚀 Publicar.'},
    {k:['abono','bultos','stock de abono','cuanto alcanza el abono','bultos disponibles','dias de fertilizacion','fecha de terminacion'], r:'En <b>🚜 Control labores</b>, botón <b>🌱 Abono</b> (junto a Indicadores): escribes los <b>bultos disponibles</b> y los reparte por zona en proporción al área pendiente de fertilizar; a <b>8 bultos/ha</b> dice cuántas hectáreas cubre cada zona, cuántos bultos faltan para toda el área y, a <b>16 ha/día</b> trabajando de domingo a domingo, cuántos <b>días</b> alcanza y la <b>fecha</b> en que se termina el abono. La dosis, el rendimiento y la fecha de inicio se pueden cambiar.'},
    {k:['unica roturacion','roturacion unica','boton roturacion','pendiente por roturacion','todo lo de roturacion'], r:'En <b>🚜 Control labores</b>, arriba de la tabla: <b>🚜 Roturación</b> junta todo lo de roturación (1ra, 2da y única) para comparar con <b>🌱 Fertilización</b>; luego <b>1ra roturación</b> (sin las de roturación única), <b>2da roturación</b> y <b>Única roturación</b> (las suertes que se roturan una sola vez, con subesca o triple), cada una por separado. Con «Pendientes» se ve lo que falta de cada una.'},
    {k:['area filtrada','area de las despajadas','cuanta area','area con filtros','area al filtrar'], r:'En <b>🚜 Control labores</b>, con <b>Todas</b> elegido, el cuadro de la derecha muestra en grande el <b>área filtrada</b> y las suertes, y lo <b>pendiente</b> de 1ra, 2da y fertilización en ellas. Cambia con cualquier filtro: zona, hacienda, edad, despaje, implemento o búsqueda. Los tres recuadros de arriba no cambian con esos filtros.'},
    {k:['bengala','suertes repetidas','suerte repetida','area doble','sumando doble','3125','3124','3126'], r:'Las suertes de <b>Bengala</b> (3124 Gertrudis, 3125 La Luisa y 3126 Lagunas) son las mismas de <b>3102</b>, <b>3106/3107</b> y <b>3233</b>. En <b>🚜 Control labores</b>, si coinciden el número, el área y la cosecha, se cuenta <b>una sola vez</b>, con el código de la hacienda (por ejemplo, la 3125-222 sale como 3106-222). Lo mismo si el Excel de caña trae un código que no está en el maestro (3106-410 es la 3107-410). Todas salen con el código del <b>maestro</b>, y también las encuentras si buscas el código viejo.'},
    {k:['quitar suerte','eliminar suerte','quitar del control','no se le van a hacer labores','sacar suerte','quitadas','retiradas','retirada','retirar suerte','retirar del control','suertes retiradas'], r:'En <b>🚜 Control labores</b>, modo editor: el botón <b>🚫</b> de la fila (o <b>🚫 Retirar del control</b> en la ficha) saca una suerte a la que ya no se le van a hacer labores; pide un motivo. No cuenta en pendientes, cerradas, indicadores ni programación (a diferencia de 🔒 Cerrar). Se ven en la pestaña <b>🚫 Retiradas</b>, donde <b>↩ Devolver</b> la regresa con todo lo que tenía anotado. Luego 🚀 Publicar.'},
    {k:['mover el inge','mover inge','estorba','arrastrar','inge virtual'], r:'Al <b>👷 Inge Virtual</b> lo puedes arrastrar: toma el botón y suéltalo donde no te estorbe; la ventana del chat se mueve tomándola de la barra azul de arriba. La página recuerda dónde los dejaste en ese navegador.'},
    {k:['celular','movil','telefono movil'], r:'La página funciona en el celular: el menú se compacta, las tablas pasan a tarjetas y las presentaciones se deslizan con el dedo.'},
  ];
  function comoTxt(t){
    const R = COMO.map(c => [c.k.filter(k => t.includes(n(k))).length, c]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]);
    return R.length ? `<b>Cómo se hace</b><br>${R[0][1].r}` : null;
  }

  // ── Búsqueda general en toda la plataforma (último recurso antes de "no entendí") ──
  function documentos(){
    const D = [];
    (typeof TEMAS !== 'undefined' ? TEMAS : []).forEach(m => D.push({tit:m.t, txt:m.d + ' ' + m.k, res:`<b>${esc(m.t)}</b><br>${esc(m.d)}${ir(m.ir)}`}));
    if (typeof protocolos === 'function') protocolos().forEach(p => D.push({tit:p.titulo, txt:`${p.titulo} ${p.tipo} ${p.activa} ${p.pasos} ${p.insumos || ''} ${p.datos || ''}`, res:`🚨 <b>${esc(p.titulo)}</b><br><small>${esc(p.activa || '')}</small><br><button type="button" class="iv-ir" data-iv-pr="${esc(p.id)}">▶ Ver presentación</button>`}));
    if (typeof proyectos === 'function') proyectos().forEach(p => D.push({tit:p.nombre, txt:`${p.nombre} ${p.tipo} ${p.hacienda} ${p.descripcion || ''} ${p.diagnostico || ''} ${p.solucion || ''} ${p.datos || ''} ${p.resultado || ''}`, res:`🏗️ <b>${esc(p.nombre)}</b><br><small>${esc(p.descripcion || '')}</small><br><button type="button" class="iv-ir" data-iv-proy="${esc(p.id)}">▶ Ver presentación</button>`}));
    if (typeof estructura === 'function') (estructura().procesos || []).forEach(p => D.push({tit:p.especifico, txt:`${p.especifico} ${p.general} ${p.nucleo}`, res:`⚙️ ${esc(p.especifico)} → <b>${esc(p.responsable)}</b> <small>(${esc(p.general)})</small>`}));
    GLOSARIO.forEach(g => D.push({tit:g.t, txt:`${g.t} ${g.k.join(' ')} ${g.d}`, res:`📘 <b>${esc(g.t)}</b><br>${esc(g.d)}`}));
    COMO.forEach(c => D.push({tit:'Cómo se hace', txt:c.k.join(' ') + ' ' + c.r.replace(/<[^>]+>/g, ''), res:c.r}));
    return D;
  }
  function buscarTodo(t){
    const W = palabras(t).map(raiz); if (!W.length) return null;
    const R = documentos().map(d => { const tx = n(d.txt), ti = n(d.tit); return [W.reduce((s, w) => s + (ti.includes(w) ? 3 : tx.includes(w) ? 1 : 0), 0), d]; })
      .filter(([s]) => s >= Math.min(2, W.length)).sort((a, b) => b[0] - a[0]).slice(0, 3);
    return R.length ? `Esto es lo que encontré en la plataforma:${lista(R.map(([, d]) => d.res))}` : null;
  }

  // ── Control labores campo (levante de socas): preguntas con datos del panel ──
  // Entiende labor (1ra / 2da roturación, roturación, fertilización), hacienda, zona y contratista, y responde
  // pendientes (con lista de suertes), realizadas y avance, cerradas, parciales, tardías, vencidas, programación
  // semanal, productos, implementos, suertes que no se roturan y agregadas a mano. null si la pregunta no es de levante.
  function levanteTxt(t){
    if (typeof labSuertes !== 'function' || typeof LAB_LABORES === 'undefined') return null;
    const T0 = labSuertes(); if (!T0.length) return null;
    const contrs = [...new Set([...(typeof LAB_CONTR !== 'undefined' ? LAB_CONTR : []), ...T0.flatMap(o => LAB_LABORES.flatMap(Lb => { const x = o.reg[Lb.k] || {}; return [x.contr, ...labRep(x).map(p => p.c)]; }))].filter(c => c && c.length > 3))];
    const contr = contrs.find(c => tiene(t, n(c)));
    const clave = tiene(t, 'levante', 'rotura', 'roturar', 'fertiliz', 'abono', 'abonar', 'abonad', 'control de labores', 'control labores', 'labores pendientes', 'labores de soca', 'labor de soca', 'despaje', 'reencalle', 'subesca', 'suertes cerradas', 'cerradas', 'cerrar suerte', 'por cerrar', 'sin cerrar', 'tardia', 'tardias', 'programacion semanal', 'suertes agregadas', 'agregadas a mano', 'no se roturan', 'no se rotura', 'labores realizadas', 'reporte de labores', 'realizado y pendiente', 'dias de lucro', 'promedio de dias')
      || (tiene(t, 'realiz', 'hicieron', 'hizo', 'ejecut') && tiene(t, 'tarde', 'tardi', 'oportun', 'a tiempo', 'fuera de tiempo'));
    if (!clave && !contr) return null;
    if (/\b\d{4}-?\d{3}\b/.test(t)) return null;   // una suerte concreta: la responde su ficha
    if (tiene(t, 'que es', 'que son', 'para que sirve', 'significa', 'como se hace')) return null;
    if (/^(como|donde|de que forma)\b/.test(t) && !tiene(t, 'va ', 'van ', 'esta ', 'estan ', 'vamos', 'falta')) return null;   // «¿cómo cierro / cargo…?»: lo explica el «cómo se hace»
    if (tiene(t, 'contratista') && !contr) return null;   // contratistas en general: bloque de contratistas
    const labs = tiene(t, '1ra', 'primera') ? ['rotur'] : tiene(t, '2da', 'segunda') ? ['rotur2'] : tiene(t, 'rotura', 'roturar', 'subesca', 'implemento') ? ['rotur', 'rotur2'] : tiene(t, 'fertiliz', 'abon', 'producto', 'dosis', 'mezcla') ? ['fert'] : [];
    const LBs = labs.length ? LAB_LABORES.filter(L => labs.includes(L.k)) : LAB_LABORES;
    const hacs = [...new Set(T0.map(o => o.x.hac).filter(Boolean))].sort((a, b) => b.length - a.length);
    const hac = hacs.find(h => (' ' + t + ' ').includes(' ' + n(h) + ' ')) || hacs.find(h => { const c = n(h).replace(/^la /, ''); return c.length > 4 && t.includes(c); });
    const z = zonaEn(t), T = T0.filter(o => (!hac || o.x.hac === hac) && (!z || +o.x.zona === z)), A = T.filter(o => !o.cierre);
    const donde = [hac ? msHacN(hac) : '', z ? 'Zona ' + z : ''].filter(Boolean).join(' · ');
    const tit = s => `<b>🚜 ${s}</b>${donde ? ` · ${esc(donde)}` : ''}`;
    const est = (o, L) => labEstado(o, L).e, haS = arr => sum(arr, o => +o.x.area || 0);
    const linea = o => `<b>${esc(o.x.s)}</b> ${esc(msHacN(o.x.hac))} · ${f2(o.x.area)} ha · ${o.dd} d de lucro`;
    const top = (arr, f, k = 12) => lista(arr.slice(0, k).map(f)) + (arr.length > k ? `<small>… y ${arr.length - k} más en el control.</small>` : '');
    const IRL = ir('lab', 'Abrir control labores campo');
    const nomL = L => `${L.ico} ${L.n}`;
    // 0. Promedio de días después de cosecha por labor (sin las suertes con corte de 2025 en el maestro): labProm
    if (tiene(t, 'promedio', 'media', 'en promedio') && tiene(t, 'lucro', 'dias') && typeof labProm === 'function') {
      const R = LBs.map(L => { const P = A.filter(o => labPorHacer(est(o, L))), H = T.filter(o => est(o, L) === 'hecha');
        const mP = labProm(P.map(o => ({d:o.dd, c:labCorteRef(o)}))), mR = labProm(H.map(o => { const op = labOport(o, L); return {d:op ? op.d : null, c:labCorteRef(o)}; }));
        const v = m => m.p == null ? '—' : `<b>${Math.round(m.p)} días</b> (${m.n} suertes${m.fuera ? `, sin ${m.fuera} con corte 2025` : ''})`;
        return `${nomL(L)}: pendientes ${v(mP)} · al ejecutar ${v(mR)}`; });
      return `${tit('Promedio de días después de cosecha por labor')}${lista(R)}<small>No cuenta las suertes con fecha de corte anterior a 2026 (en el maestro quedaron con corte de 2025 y sus días salen muy altos). Las listas del control quedan ordenadas de mayor a menor días después de cosecha.</small> ${IRL}`;
    }
    // 1. Cerradas (y las que esperan cierre a mano)
    if (tiene(t, 'cerrad', 'cerrar', 'cierre')) {
      const PC = A.filter(o => labTodoHecho(o));
      if (tiene(t, 'por cerrar', 'sin cerrar', 'falta cerrar', 'faltan cerrar', 'faltan por cerrar', 'pendiente', 'confirmar', 'revisar'))
        return `${tit('Suertes con todo realizado que esperan cierre a mano')}: <b>${PC.length}</b> · ${ha(haS(PC))}${top(PC, o => `${linea(o)}${o.x.par ? ` · el Excel la marca parcial (${f2(o.x.par)} ha)` : ` · parcial: ${LAB_LABORES.filter(L => (o.reg[L.k] || {}).at === 'parcial').map(L => `${L.n} ${f2(labHaReal(o, o.reg[L.k]))} ha`).join(', ')}`}`)}Se cierran con <b>🔒 Cerrar</b> en la fila (modo editor) si ya se completó o no se va a completar.${IRL}`;
      const C = T.filter(o => o.cierre), au = C.filter(o => o.cierre.auto).length, H = {};
      C.forEach(o => { const k = msHacN(o.x.hac) || '—'; H[k] = (H[k] || 0) + (+o.x.area || 0); });
      return `${tit('Suertes cerradas')}: <b>${C.length}</b> · <b>${ha(haS(C))}</b> (${au} solas al 100 %, ${C.length - au} a mano). Ya no suman en proceso: quedan <b>${A.length}</b> suertes en proceso · ${ha(haS(A))}.${!hac ? lista(Object.entries(H).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([h, v]) => `${esc(h)}: ${ha(v)}`)) : top(C, linea)}${PC.length ? `<br>${PC.length} más tienen todo realizado pero con algún parcial: pregunta «¿qué suertes faltan por cerrar?».` : ''} Se ven con el botón <b>🔒 Cerradas</b>.${IRL}`;
    }
    // 2. Parciales
    if (tiene(t, 'parcial')) {
      const P = A.filter(o => o.x.par || LBs.some(L => est(o, L) === 'hecha' && (o.reg[L.k] || {}).at === 'parcial'));
      return `${tit('Suertes en proceso con labores parciales')}: <b>${P.length}</b>${top(P, o => `${linea(o)} · ${[...LBs.filter(L => est(o, L) === 'hecha' && (o.reg[L.k] || {}).at === 'parcial').map(L => `${L.n} hecha en ${f2(labHaReal(o, o.reg[L.k]))} ha`), o.x.par ? `Excel: parcial ${f2(o.x.par)} ha` : ''].filter(Boolean).join(' · ')}`)}${IRL}`;
    }
    // 2b. Realizadas tardías u oportunas (días después de cosecha al ejecutar vs fin de la ventana): labOport
    if (typeof labOport === 'function' && tiene(t, 'realiz', 'hech', 'ejecut', 'hizo', 'hicieron') && tiene(t, 'tardi', 'oportun', 'a tiempo', 'fuera de tiempo', 'tarde')) {
      const quiere = tiene(t, 'oportun', 'a tiempo') && !tiene(t, 'tardi', 'tarde') ? 'ok' : 'tarde';
      return `${tit(`Labores realizadas ${quiere === 'ok' ? 'oportunas' : 'tardías'}`)} <small>(días después de cosecha al ejecutar vs fin de la ventana de ⚙️ Parámetros)</small>${LBs.map(L => { const R = T.map(o => ({o, op:labOport(o, L)})).filter(x => est(x.o, L) === 'hecha' && x.op && (quiere === 'ok' ? !x.op.tarde : x.op.tarde)).sort((a, b) => b.op.d - a.op.d);
        return `<br>${nomL(L)} (ventana hasta el día ${labPar()[L.k][1]}): <b>${R.length}</b> suertes · ${ha(sum(R, x => labHaReal(x.o, x.o.reg[L.k])))}${top(R, x => `<b>${esc(x.o.x.s)}</b> ${esc(msHacN(x.o.x.hac))} · hecha ${labF(x.o.reg[L.k].r)} a los <b>${x.op.d} d</b>${labContrTxt(x.o.reg[L.k]) ? ' · ' + esc(labContrTxt(x.o.reg[L.k])) : ''}`, 8)}`; }).join('')}<br>Todo el detalle (con Excel) en <b>📋 Realizado y pendiente</b>.${IRL}`;
    }
    // 3. Tardías (pendientes con más de LAB_TARDE días después de cosecha)
    if (tiene(t, 'tardi', 'mas de 60', 'muy atrasad', 'mas atrasad', 'criticas', 'critica')) {
      const R = A.filter(o => o.dd > LAB_TARDE && LBs.some(L => labPorHacer(est(o, L)))).sort((a, b) => b.dd - a.dd);
      return `${tit(`Pendientes tardías (más de ${LAB_TARDE} días después de cosecha)`)}${labs.length ? ` · ${LBs.map(L => L.n).join(' y ')}` : ''}: <b>${R.length}</b> suertes · ${ha(haS(R))}${top(R, o => `${linea(o)} · falta: ${LBs.filter(L => labPorHacer(est(o, L))).map(L => L.n).join(', ')}`)}${IRL}`;
    }
    // 4. Vencidas o atrasadas
    if (tiene(t, 'vencid', 'atrasad')) {
      return `${tit('Labores vencidas o atrasadas')}${LBs.map(L => { const V = A.filter(o => ['vencida', 'atrasada'].includes(est(o, L))).sort((a, b) => b.dd - a.dd);
        return `<br>${nomL(L)}: <b>${V.length}</b> suertes · ${ha(sum(V, o => labHa(o, L)))}${top(V, linea, 8)}`; }).join('')}${IRL}`;
    }
    // 5. Un contratista: hectáreas realizadas por labor y lo que tiene asignado sin hacer
    if (contr) {
      const fil = LBs.map(L => { let h = 0; const S = [], asig = [];
        T.forEach(o => { const x = o.reg[L.k] || {}, R = labRep(x), e = est(o, L);
          const mio = R.length ? sum(R.filter(p => n(p.c) === n(contr)), p => +p.ha || 0) : n(x.contr || '') === n(contr) ? labHaReal(o, x) : 0;
          if (e === 'hecha' && mio > 0) { h += mio; S.push(o); } else if (e !== 'hecha' && n(x.contr || '') === n(contr)) asig.push(o); });
        return {L, h, S, asig}; });
      return `${tit(`${esc(contr)} en levante`)}${lista(fil.map(f => `${nomL(f.L)}: <b>${ha(f.h)}</b> realizadas en ${f.S.length} suertes${f.asig.length ? ` · ${f.asig.length} asignadas sin realizar (${f.asig.map(o => esc(o.x.s)).slice(0, 8).join(', ')})` : ''}`))}Total realizado: <b>${ha(sum(fil, f => f.h))}</b>.${IRL}`;
    }
    // 6. Productos de fertilización / implementos de roturación
    if (tiene(t, 'producto', 'mezcla', 'dosis', 'implemento', 'subesca', 'triple', 'convencional')) {
      const esF = tiene(t, 'producto', 'mezcla', 'dosis', 'fertiliz', 'abon'), M = {}, sinA = {v:0};
      T.forEach(o => (esF ? [LAB_LABORES.find(L => L.k === 'fert')] : LAB_LABORES.filter(L => L.k !== 'fert')).forEach(L => { if (est(o, L) !== 'hecha') return;
        const x = o.reg[L.k] || {}, k = esF ? [x.prod, x.dosis ? `dosis ${x.dosis}` : ''].filter(Boolean).join(' · ') : x.impl; const h = labHaReal(o, x);
        if (k) M[k] = (M[k] || 0) + h; else sinA.v += h; }));
      const E = Object.entries(M).sort((a, b) => b[1] - a[1]);
      return `${tit(esF ? 'Productos de fertilización (ha fertilizadas)' : 'Implementos en roturación (ha roturadas, 1ra y 2da)')}${E.length ? lista(E.map(([k, v]) => `${esc(k)}: <b>${ha(v)}</b>`)) : '<br>Aún no hay nada anotado en las fichas.'}${sinA.v > 0.005 ? `<small>+ ${ha(sinA.v)} realizadas sin anotar en la ficha 📝.</small>` : ''}${IRL}`;
    }
    // 7. Programación semanal
    if (tiene(t, 'program')) {
      const w = labPgSemana(), P = (labProg()[w] || []).filter(r => (!labs.length || labs.includes(r.lab)) && (!hac || T.some(o => o.key === r.key)));
      const fd = d => /^\d{4}-\d{2}-\d{2}/.test(d || '') ? labF(d) : esc(d || '');
      const g = LBs.map(L => { const R = P.filter(r => r.lab === L.k); return R.length ? `${nomL(L)}: ${R.length} suertes · ${ha(sum(R, r => +r.ha || (T0.find(o => o.key === r.key) || {x:{}}).x.area || 0))} (${R.filter(r => r.ok).length} ejecutadas)` : ''; }).filter(Boolean);
      return `${tit(`Programación de la semana del ${labF(w)}`)}: <b>${P.length}</b> labores${lista(g)}${top(P, r => { const L = LAB_LABORES.find(x => x.k === r.lab) || {n:r.lab}; return `<b>${esc(r.s || '')}</b> · ${esc(L.n)}${r.dia ? ` · ${fd(r.dia)}` : ''}${r.contr ? ` · ${esc(r.contr)}` : ''}${r.pa ? ` · parcial ${f2(+r.ha || 0)} ha` : ''} · ${r.ok ? '✓ ejecutada' : 'pendiente'}`; }, 15)}Se arma con <b>📤 Enviar</b> en cada fila y se ve en <b>📅 Programación semanal</b>.${IRL}`;
    }
    // 8. Suertes que no se roturan (plantillas o 2da de una roturación única)
    if (tiene(t, 'no se rotura', 'no se roturan', 'plantilla', 'unica')) {
      const N = T.filter(o => est(o, LAB_LABORES[0]) === 'noaplica'), U = T.filter(o => est(o, LAB_LABORES[0]) !== 'noaplica' && est(o, LAB_LABORES[1]) === 'noaplica');
      return `${tit('Roturación que no aplica')}<br>No se roturan (plantillas, corte 1, o marcadas así): <b>${N.length}</b> · ${ha(haS(N))}${top(N, linea, 8)}Con roturación única (subesca o triple, sin 2da): <b>${U.length}</b> · ${ha(haS(U))}${IRL}`;
    }
    // 9. Agregadas a mano
    if (tiene(t, 'agregad', 'a mano', 'manual')) {
      const M = T.filter(o => o.fuente === 'manual');
      return `${tit('Suertes agregadas a mano')} (aún no vienen en el Excel de labores pendientes): <b>${M.length}</b>${top(M, o => `${linea(o)} · corte ${labF(o.x.ultCorte)}`)}${IRL}`;
    }
    // 10. Realizadas y avance (incluye las cerradas)
    if (tiene(t, 'realizad', 'hecha', 'hechas', 'hecho', 'avance', 'porcentaje', 'llevamos', 'ejecutad', 'se ha hecho', 'se han hecho', 'cumplimiento')) {
      return `${tit('Avance del levante')} (suertes en proceso y cerradas)<br><small>El detalle de cada labor (fecha, días, oportuna o tardía, con Excel) está en <b>📋 Realizado y pendiente</b>.</small>${lista(LBs.map(L => { const ap = T.filter(o => est(o, L) !== 'noaplica'), H = ap.filter(o => est(o, L) === 'hecha'), hr = sum(H, o => labHaReal(o, o.reg[L.k])), tot = haS(ap);
        return `${nomL(L)}: <b>${ha(hr)}</b> realizadas de ${ha(tot)} (<b>${tot ? f2(hr / tot * 100) : 0} %</b>) · ${H.length} de ${ap.length} suertes`; }))}${IRL}`;
    }
    // 11. Pendientes (por defecto): por labor, con lista de suertes si se pide una labor, hacienda o zona
    const pend = LBs.map(L => { const P = A.filter(o => labPorHacer(est(o, L))).sort((a, b) => b.dd - a.dd); return {L, P, h:sum(P, o => labHa(o, L)), v:P.filter(o => ['vencida', 'atrasada'].includes(est(o, L))).length, pr:P.filter(o => ['programada', 'atrasada'].includes(est(o, L))).length, sd:A.filter(o => est(o, L) === 'sindato').length}; });
    const detalle = labs.length || hac || z || tiene(t, 'que suertes', 'cuales', 'lista', 'listado');
    const resumen = `${tit('Control de labores de levante')} · <b>${A.length}</b> suertes en proceso (${ha(haS(A))})${T.length > A.length ? ` · ${T.length - A.length} cerradas (${ha(haS(T.filter(o => o.cierre)))}) que ya no suman` : ''}`;
    const filas = pend.map(d => `${nomL(d.L)}: <b>${ha(d.h)}</b> pendientes en ${d.P.length} suertes${d.v ? ` · <b style="color:#b91c1c">${d.v} vencidas</b>` : ''}${d.pr ? ` · ${d.pr} programadas` : ''}${d.sd ? ` · ${d.sd} sin dato en el Excel` : ''}`);
    if (detalle) return `${resumen}${pend.map((d, i) => `<br>${filas[i]}${top(d.P, o => `${linea(o)} · ${LAB_EST[est(o, d.L)].n.toLowerCase()}`, labs.length === 1 ? 15 : 8)}`).join('')}${IRL}`;
    const H = {}; pend.forEach(d => d.P.forEach(o => { const k = msHacN(o.x.hac) || '—'; H[k] = (H[k] || 0) + labHa(o, d.L); }));
    return `${resumen}${lista(filas)}Haciendas con más hectáreas pendientes: ${Object.entries(H).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([h, v]) => `${esc(h)} ${ha(v)}`).join(' · ')}.<br><small>También puedes preguntar: «¿qué suertes faltan por fertilizar en La Luisa?», «¿cuántas suertes cerradas hay?», «¿qué ha hecho Riocas?», «suertes tardías», «programación de la semana», «avance de la fertilización».</small>${IRL}`;
  }

  const AYUDA = `Soy el <b>Inge Virtual</b> 👷 (si te estorbo, arrástrame a otro lado de la pantalla). Conozco toda la plataforma: comité APS, presupuesto 2026 y 2027, días después de cosecha, agronomía, simulador, <b>niveles freáticos</b>, <b>lluvias</b>, <b>maestro de suertes</b>, cosecha vs niveles, proyectos, protocolos de emergencia, el equipo y conceptos de ingeniería agrícola y civil. Prueba:`;
  const EJEMPLOS = ['Resumen de la semana', '¿Cómo están los niveles freáticos?', '¿Qué suertes están en nivel crítico?', '¿Cuánto llovió en marzo?', '¿Qué se corta en noviembre?', 'Variedades de La Luisa 1', 'Suertes candidatas a renovar', '¿Cuánto falta del presupuesto 2026?', '¿En qué estado está la 3111-131?', '¿Qué hacer si se rompe un dique?', '¿Quién es el jefe de zona 1?', '¿Qué es la descepada?'];

  function responder(pregunta){
    const t = n(pregunta);
    if (!t) return AYUDA;
    if (/^(hola|buenas|buenos|hey|que mas|saludos)\b/.test(t) && t.split(' ').length < 4) return `¡Hola! ${AYUDA}`;
    if (tiene(t, 'gracias', 'listo', 'perfecto') && t.split(' ').length < 4) return 'Con gusto 👷. ¿Algo más?';
    if (tiene(t, 'ayuda', 'que sabes', 'que puedes', 'que preguntas')) return AYUDA;
    if (typeof COSTOS !== 'undefined' && COSTOS && !/^(como|donde|de que forma)\b/.test(t) && tiene(t, 'costo', 'costos', 'real') && tiene(t, 'presupuesto', 'versus', 'vs', 'comparativo', 'comparar')) {
      const sc = (pregunta.match(/\d{4}-\d{3}/) || [])[0], L = costVs().filter(x => (x.adeR || x.preR) && (sc ? x.s === sc : x.est === 'semb')), T = costVsSuma(L), f = k => T[k + 'A'] ? `<b>${money(Math.round(T[k + 'Rh']))}/ha</b> vs ${money(Math.round(T[k + 'Ph']))}/ha de presupuesto` : 'sin costos';
      return L.length ? `<b>Real vs presupuesto · ${sc ? esc(sc) : L.length + ' suertes sembradas'}</b>${lista([`🚧 Adecuación: ${f('ade')}`, `🌱 Preparación: ${f('pre')}`, `Total: ${moneyM(T.tR)} de ${moneyM(T.tP)} → ${T.dif >= 0 ? 'por debajo' : 'por encima'} <b>${moneyM(Math.abs(T.dif))}</b>`])}${costPrepFalta().length ? `⚠️ No es ahorro todavía: ${costPrepFalta().map(c => esc(costNom(c).toLowerCase())).join(' y ')} no aparecen en las planillas.` : ''}${ir('simulador', 'Abrir costos')}` : `No hay costos para comparar${sc ? ' en la ' + esc(sc) : ''}.`;
    }
    // Costos reales de las planillas (solo en este PC, ya leídos): APS separado en adecuación y preparación, y Levante
    if (typeof COSTOS !== 'undefined' && COSTOS && !/^(como|donde|de que forma)\b/.test(t) && tiene(t, 'costo', 'costos') && tiene(t, 'adecuacion', 'preparacion', 'aps', 'levante', 'real', 'reales')) {
      const sc = (pregunta.match(/\d{4}-\d{3}/) || [])[0], porHa = (v, a) => a ? `${money(Math.round(v / a))}/ha` : 'sin área';
      if (tiene(t, 'levante')) { const L = costLevante().L.filter(x => x.tot > 0 && (sc ? x.s === sc : !x.o.cierre)), v = sum(L, x => x.tot);
        if (!L.length) return `No hay costos de Levante en las planillas${sc ? ' para la ' + esc(sc) + ' desde su última cosecha' : ''}.${ir('simulador', 'Abrir costos')}`;
        return `<b>Costo real de Levante${sc ? ' · ' + esc(sc) : ' · en proceso'}</b>${lista([`Total <b>${moneyM(v)}</b> en ${L.length} suertes con costo`, `Vamos en <b>${porHa(v, sum(L, x => x.a))}</b>`])}${ir('simulador', 'Abrir costos')}`; }
      const A = costAPS().filter(x => x.tot > 0 && (sc ? x.s === sc : x.est !== 'otra')), a = sum(A, x => x.a), v = k => sum(A, x => x[k]);
      if (!A.length) return `No hay costos de APS en las planillas${sc ? ' para la ' + esc(sc) : ''}.${ir('simulador', 'Abrir costos')}`;
      return `<b>Costo real de APS${sc ? ' · ' + esc(sc) : ' · suertes del comité'}${costE.anio ? ' · ' + costE.anio : ''}</b>${lista([`🚧 Adecuación: <b>${moneyM(v('ade'))}</b> · ${porHa(v('ade'), a)}`, `🌱 Preparación: <b>${moneyM(v('pre'))}</b> · ${porHa(v('pre'), a)}`, `Total: <b>${moneyM(v('tot'))}</b> · ${porHa(v('tot'), a)}`])}${ir('simulador', 'Abrir costos')}`;
    }
    if (tiene(t, 'presentacion', 'diapositiva', 'power point', 'powerpoint', 'pptx') && !tiene(t, 'proyecto', 'protocolo', 'emergencia')) { const r = comoTxt('presentacion del comite power point pptx diapositivas'); if (r) return r; }
    if (tiene(t, 'fertirrio') && tiene(t, 'suertes', 'marcar', 'marco', 'filtro', 'filtrar', 'boton', 'tienen', 'labores')) { const r = comoTxt('marcar fertirrio'); if (r) return r; }
    if (tiene(t, 'varias', 'varios') && tiene(t, 'program')) { const r = comoTxt('varias suertes en la programacion'); if (r) return r; }
    if (tiene(t, 'implemento') && tiene(t, 'olvid', 'olvida', 'olvide', 'olvido', 'estandar', 'por defecto', 'sin implemento')) { const r = comoTxt('se me olvida el implemento'); if (r) return r; }
    if (tiene(t, 'bengala', 'repetida', 'repetidas')) { const r = comoTxt(t); if (r) return r; }
    { const lv = levanteTxt(t); if (lv) return lv; }
    // Control labores campo: contratistas (lista de la ficha y hectáreas realizadas anotadas por labor)
    if (typeof labIndDatos === 'function' && tiene(t, 'contratista', 'contratistas') && !tiene(t, 'tarifa', 'costo', 'simulador')) {
      const D = labIndDatos(), C = [...LAB_CONTR, 'Otros'];
      const fil = D.por.map(d => { const an = C.filter(n => d.contr[n]).map(n => `${esc(n)} <b>${ha(d.contr[n])}</b>`);
        return `${d.Lb.ico} ${d.Lb.n}: ${an.length ? an.join(' · ') : 'sin contratistas anotados'}${d.contr['Sin anotar'] ? ` <span style="color:#64748b">(+ ${ha(d.contr['Sin anotar'])} realizadas sin anotar)</span>` : ''}`; });
      return `<b>🚜 Contratistas de levante</b>: ${LAB_CONTR.map(esc).join(', ')} (u «Otro…» en la ficha 📝 de cada suerte).${lista(fil)}Más detalle en <b>📊 Indicadores</b> del control.${ir('lab', 'Abrir control labores campo')}`;
    }
    // 1) Cómo usar la plataforma
    if (/^(como|donde|de que forma)\b/.test(t) && !tiene(t, 'va ', 'van ', 'esta ', 'estan ', 'vamos')) { const r = comoTxt(t); if (r) return r; }

    const hac = hacEn(t), S = suertesEn(t, hac), z = zonaEn(t);
    // 2) Una suerte concreta
    if (S.length === 1) {
      const F = fichaSuerte(S[0]); let frase = '';
      if (tiene(t, 'lucro', 'dias')) frase = F.dias != null ? `La suerte ${esc(S[0].s)} de ${esc(S[0].h)} tiene <b>${F.dias} días de lucro</b>.` : 'No tengo días de lucro para esa suerte.';
      else if (tiene(t, 'corte')) frase = F.M && F.M[0] ? `Último corte (maestro): <b>${fechaLarga(F.M[0])}</b>.` : 'No tengo la fecha de corte de esa suerte.';
      else if (tiene(t, 'siembra', 'sembro', 'sembrada', 'se siembra')) frase = F.L.some(l => l.e === 'SEMBRADA') ? `Está <b>sembrada</b>${F.M && F.M[1] ? ` (maestro: ${fechaLarga(F.M[1])})` : ''}.` : F.R ? 'Está <b>en ruta de siembra</b>.' : 'Aún <b>no está sembrada</b>.';
      else if (tiene(t, 'estado', 'como va', 'como esta', 'en que va', 'que pasa')) frase = F.P ? `Está en <b>${esc(cap(F.P.labor))}</b>.` : F.L.some(l => l.e === 'SEMBRADA') ? 'Está <b>sembrada</b>.' : F.R ? 'Está <b>en ruta de siembra</b>.' : F.L.length ? 'Está <b>pendiente</b> y no aparece en labores esta semana.' : F.P26 ? 'Está en el <b>presupuesto 2026</b> pero <b>no aparece en el comité</b> (sin iniciar).' : F.Q ? 'Está en el <b>programa 2027</b>.' : '';
      else if (tiene(t, 'presupuesto', 'ppto')) frase = F.P26 ? `Sí está en el presupuesto 2026 (${MESES[F.P26.mes - 1] || '—'}).` : 'No está en el presupuesto 2026.';
      else if (tiene(t, 'area', 'hectarea', 'cuantas ha', 'tamano')) frase = `Tiene <b>${ha(F.area)}</b>.`;
      else if (tiene(t, 'variedad')) { const v = (F.R && F.R.variedad) || (F.L[0] && F.L[0].v) || (F.Q && F.Q.v1); frase = v ? `Variedad: <b>${esc(v)}</b>.` : 'No tengo variedad registrada.'; }
      else if (tiene(t, 'contratista', 'quien')) frase = F.P && F.P.cont && F.P.cont !== '—' ? `Contratista: <b>${esc(F.P.cont)}</b>.` : F.R && F.R.cont ? `Contratista de siembra: <b>${esc(F.R.cont)}</b>.` : 'No tiene contratista asignado esta semana.';
      return (frase ? frase + '<br>' : '') + F.html;
    }
    if (S.length > 1) return `Encontré ${S.length} suertes con ese número. ¿Cuál?${lista(S.slice(0, 12).map(x => `<a href="#" class="iv-preg" data-q="${esc(x.s)} ${esc(x.h)}">${esc(x.s)} · ${esc(x.h)}</a>`))}`;

    // 3) Definiciones explícitas ("qué es…")
    const g = buscarConcepto(t);
    const definir = tiene(t, 'que es', 'que son', 'para que', 'como se hace', 'explica', 'definicion', 'significa', 'diferencia', 'cual es la funcion', 'sirve', 'como se calcula', 'como calcular', 'tipos de', 'recomend', 'como se mide', 'cada cuanto', 'cuantos bultos', 'que tan');
    if (g && definir && !tiene(t, 'promedio')) { const g2 = conceptoPuntuado(t); const x = g2 && g2.puntos > 9 ? g2 : g; return `<b>${x.t}</b><br>${x.d}`; }
    // Preguntas técnicas (mecanización, obras, suelos, riego) que no piden datos del comité
    const tecnica = tiene(t, 'necesito', 'como se', 'como calculo', 'como calibr', 'calibr', 'calcul', 'disen', 'consume', 'consumo', 'velocidad', 'cuantos metros', 'cuanto dura', 'cuando se', 'permiso', 'seguridad con', 'que equipo', 'que maquina', 'que tractor', 'partes de', 'tipos', 'recomend', 'norma', 'ensayo', 'como hago', 'como se hace', 'como funciona', 'para que sirve', 'que hago con', 'mantenimiento');
    const pideDatos = tiene(t, 'suertes', 'semana', 'comite', 'presupuesto', 'ppto', 'sembrad', 'lucro', 'proyecto', 'estan en', 'hay en', 'cuantas suertes') || hac;
    if ((tecnica || definir) && !pideDatos) { const g2 = conceptoPuntuado(t); if (g2) return `<b>${g2.t}</b><br>${g2.d}`; }

    // 4) Protocolos de emergencia
    if (tiene(t, 'protocolo', 'emergencia', 'que hacer si', 'que hago si', 'se rompe', 'ruptura', 'incendio', 'derrame', 'accidente', 'ola invernal', 'invierno', 'creciente', 'inund', 'libro de reaccion')) {
      if (tiene(t, 'que protocolos', 'cuales protocolos', 'protocolos hay', 'lista de protocolos') || (tiene(t, 'protocolos') && !protocoloEn(t))) {
        return `<b>Protocolos de emergencia</b>${lista(protocolos().map(p => `${esc(p.titulo)}${p.borrador ? ' <small>(borrador)</small>' : ''} <a href="#" class="iv-preg" data-q="protocolo ${esc(p.titulo)}">ver</a>`))}${ir('proto', 'Abrir protocolos')}`;
      }
      const p = protocoloEn(t); if (p) return protocoloTxt(p, t);
    }
    // 5) Personas y cargos
    if (tiene(t, 'quien', 'jefe', 'coordinador', 'coordinadora', 'analista', 'tecnico', 'telefono', 'celular', 'contacto', 'numero de', 'especialista', 'practicante', 'maestro de obra', 'cargo')) {
      const r = personasTxt(t); if (r) return r;
      if (tiene(t, 'responsable', 'encargado', 'a cargo', 'quien')) { const r2 = procesosTxt(t); if (r2) return r2; }
    }
    if (tiene(t, 'responsable', 'encargado', 'a cargo de', 'procesos')) { const r = procesosTxt(t); if (r) return r; }
    // 6) Proyectos ejecutados
    const pj = proyectoEn(t);
    if (tiene(t, 'proyecto', 'obra', 'ejecutad', 'ranchera', 'bombeo', 'drenaje entubado', 'estacion') || (pj && tiene(t, 'costo', 'costó', 'inversion', 'cuanto', 'estado'))) {
      if (pj) return proyectoTxt(pj);
      const L = typeof proyectos === 'function' ? proyectos() : [];
      if (L.length) return `<b>Proyectos ejecutados</b> (${L.length} · ${moneyM(sum(L, p => +p.inversion || 0))})${lista(L.map(p => `${esc(p.nombre)} · ${esc(p.estado || '')} <a href="#" class="iv-preg" data-q="proyecto ${esc(p.nombre)}">ver</a>`))}${ir('proy', 'Abrir proyectos')}`;
    }
    // Lluvias, cosecha vs niveles y niveles freáticos
    if (tiene(t, 'lluvi', 'llovi', 'precipit', 'pluvio', 'aguacero') && !definir) return lluviaTxt(t);
    if (tiene(t, 'cosecha vs', 'cosechadas', 'sustento', 'afectacion por', 'afectacion de cosecha', 'afectacion en cosecha')) return cosechaNFTxt();
    if (tiene(t, 'freatic', 'pozo', 'piezometr', 'isobata', 'nivel del agua', 'nivel de agua', 'nivel critico', 'niveles critico') && typeof freatico === 'function' && freatico()) return freaticoTxt(t);
    // Maestro de suertes
    if (tiene(t, 'maestro', 'variedades', 'variedad', 'proximo corte', 'proximos cortes', 'se corta', 'se cortan', 'cortar', 'por cosechar', 'a cosechar', 'numero de corte', 'cortes', 'edad', 'tch', 'toneladas', 'aforo', 'candidat') && !tiene(t, '2027', 'presupuesto')) return maestroTxt(t);
    // 7) Presupuesto 2026 (cruce) y 2027
    if (tiene(t, '2027', 'renueva', 'renovar') && !tiene(t, '2026')) return ppto27(t);
    if (tiene(t, 'presupuesto', 'ppto', 'atrasad', 'retrasad', 'fuera de presupuesto', 'cumplimiento') && !tiene(t, '2027')) return ppto26Txt(t);
    // 8) Días de lucro
    if (tiene(t, 'lucro', 'dias promedio') && !tiene(t, 'agronomia', 'real')) return lucroTxt(t);
    // 9) Agronomía
    if (tiene(t, 'agronomia', 'fecha de siembra real', 'lucro cesante real', 'lucro real') && typeof agroFilas === 'function') {
      const A = agroFilas(), PL = typeof promedioLucro === 'function' ? promedioLucro(A) : null, PM = typeof promedioLucro === 'function' ? promedioLucro(A, 'mLucro') : null;
      return `<b>Gestión Agronomía</b>${lista([`${A.length} suertes · ${ha(sum(A, x => x.a))}`, `${A.filter(x => x.fecha).length} con fecha de siembra real registrada`,
        PM && PM.prom != null ? `Lucro cesante promedio (maestro): <b>${Math.round(PM.prom)} días</b>` : '', PL && PL.prom != null ? `Lucro cesante real: <b>${Math.round(PL.prom)} días</b>` : ''].filter(Boolean))}${ir('agro', 'Abrir agronomía')}`;
    }
    // 10) Costos, tarifas y simulador
    const c = contratistaEn(t);
    if (tiene(t, 'tarifa', 'cuanto cuesta', 'cuanto vale', 'precio', 'valor de')) {
      if (tiene(t, 'hectarea', 'preparar', 'preparacion') && !c) {
        const Pp = (DB.sim && DB.sim.ppto) || [], tot = sum(Pp, l => (+l.cant || 0) * (+l.costo || 0));
        if (Pp.length) return `<b>Costo presupuestado de preparación por hectárea</b>${lista(Pp.map(l => `${esc(l.labor)}: ${l.cant} pases × ${money(l.costo)} = <b>${money(l.cant * l.costo)}</b>`))}Total: <b>${money(tot)}/ha</b>${ir('simulador', 'Abrir el simulador')}`;
      }
      const r = buscarTarifas(t, c && c[0]); if (r) return r;
    }
    if (tiene(t, 'costo', 'simulador', 'sobrecosto', 'ahorro', 'inversion') && typeof simSuertes === 'function') {
      const L = simSuertes(), tot = sum(L, s => s.total), ppT = sum(L, s => s.pptoTotal);
      return `<b>Simulador · suertes en proceso</b>${lista([`Costo proyectado <b>${moneyM(tot)}</b> vs presupuesto ${moneyM(ppT)} → ${ppT - tot >= 0 ? 'ahorro' : 'sobrecosto'} <b>${moneyM(Math.abs(ppT - tot))}</b>`,
        ...L.map(s => `${esc(s.r.sue)} ${esc(s.r.hac)}: ${moneyM(s.total)} (${s.dif >= 0 ? 'ahorro' : 'sobrecosto'} ${money(Math.abs(s.dif))}/ha)`)])}${ir('simulador', 'Abrir el simulador')}`;
    }
    if (c) {
      const P = DB.proceso.filter(r => r.cont === c[0]), R = DB.ruta.filter(r => r.cont === c[0]), T = tarifas().filter(x => x.contratista === c[0]);
      return `<b>${esc(c[0])}</b>${lista([P.length ? `En proceso: ${P.map(r => `${esc(r.sue)} ${esc(r.hac)} (${esc(cap(r.labor))})`).join(', ')}` : 'Sin suertes en proceso esta semana',
        R.length ? `En ruta de siembra: ${R.map(r => esc(r.s)).join(', ')}` : '', T.length ? `${T.length} tarifas en el simulador (pregunta "tarifas de ${esc(cap(c[0]))}")` : ''].filter(Boolean))}`;
    }
    // 11) Labores, comparativo, ruta, arroz
    if (tiene(t, 'semana pasada', 'semana anterior', 'comparacion', 'comparativo', 'que cambio', 'cambios')) return comparativoTxt();
    const labores = ['descepada', 'nivelacion', 'land plane', 'subsuelo', 'rastra', 'pulida', 'surcada', 'canterizador'];
    const lab = labores.find(l => t.includes(l));
    if (lab && !definir) return porLaborTxt(lab);
    if (tiene(t, 'labores', 'en proceso', 'proceso', 'labor')) return porLaborTxt('');
    if (tiene(t, 'ruta', 'por sembrar', 'proximas a sembrar', 'siembra esta semana', 'semillero', 'bandereo')) return DB.ruta.length
      ? `<b>Ruta de siembra · ${esc(DB.meta.semana)}</b>${lista(DB.ruta.map(r => `${esc(r.s)} ${esc(r.h)} · ${ha(r.a)} · ${esc(r.variedad || '—')} · semillero ${esc(r.semillero || '—')}${r.cont ? ' · ' + esc(r.cont) : ''}`))}` : 'No hay suertes en ruta de siembra esta semana.';
    if (tiene(t, 'arroz')) {
      const A = DB.lotes.filter(l => l.c === 'ARROZ' && (!z || l.z === z));
      return `<b>Suertes con arroz</b> (${A.length} · ${ha(sum(A, l => l.a))})${lista(A.map(l => `${esc(l.s)} ${esc(l.h)} · ${ha(l.a)} · ${l.e === 'SEMBRADA' ? 'sembrada' : 'pendiente'}`))}`;
    }
    // 12) Rankings
    if (tiene(t, 'mas area', 'mayor area', 'mas grande', 'mas hectareas')) { const L = DB.lotes.slice().sort((a, b) => b.a - a.a); return `<b>Suertes con más área</b>${lista(L.slice(0, 6).map(l => `${esc(l.s)} ${esc(l.h)} · <b>${ha(l.a)}</b> · ${l.e.toLowerCase()}`))}`; }
    if (tiene(t, 'mas dias', 'mayor', 'prioridad', 'priorizar', 'mas atrasad', 'urgente', 'mas lucro')) {
      const pen = DB.lotes.filter(l => l.e !== 'SEMBRADA').sort((a, b) => dl(b) - dl(a));
      return `<b>Pendientes con más días de lucro</b>${lista(pen.slice(0, 8).map(l => `${esc(l.s)} ${esc(l.h)} · <b>${dl(l)} días</b> · ${ha(l.a)}`))}`;
    }
    // 13) Hacienda / zona / resumen
    if (hac) return resumenHacienda(hac, t);
    if (z) return totales(z);
    if (tiene(t, 'sembrad', 'avance', 'cuantas hectareas', 'total', 'pendiente', 'falta', 'resumen', 'como vamos', 'como va', 'semana', 'llevamos', 'indicador')) return totales(0);
    // 14) Personas por nombre suelto ("luis acosta")
    { const r = personasTxt(t); if (r) return r; }
    if (g) return `<b>${g.t}</b><br>${g.d}`;
    // 15) Búsqueda en toda la plataforma
    const b = buscarTodo(t); if (b) return b;
    return `No encontré eso todavía 🤔. Puedo responder sobre: <b>suertes</b> (por número y hacienda), <b>haciendas y zonas</b>, <b>resumen de la semana</b>, <b>presupuesto 2026</b> (qué falta, atrasadas), <b>2027</b>, <b>días de lucro</b>, <b>labores</b> y <b>ruta</b>, <b>costos y tarifas</b>, <b>niveles freáticos</b> (pozos, áreas críticas), <b>lluvias</b> (por mes, hacienda o zona), <b>maestro de suertes</b> (variedades, próximos cortes, edad, cortes, TCH), <b>cosecha vs niveles</b>, <b>proyectos</b>, <b>protocolos de emergencia</b>, <b>personas y cargos</b>, y conceptos de ingeniería (pregunta "¿qué es…?").`;
  }
  return {responder, AYUDA, EJEMPLOS};
})();

// ── Ventana del chat ──
(function(){
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'iv-fab'; btn.title = 'Inge Virtual: pregúntame sobre la plataforma de Ingeniería Agrícola';
  btn.innerHTML = '<span>👷</span><b>Inge Virtual</b>';
  const win = document.createElement('div');
  win.className = 'iv-win'; win.hidden = true;
  win.innerHTML = `<div class="iv-h"><span class="iv-av">👷</span><div><b>Inge Virtual</b><small>Ingeniería Agrícola · Riopaila Agrícola</small></div><button type="button" class="iv-borrar" title="Borrar la conversación">🗑 Borrar chat</button><button type="button" class="iv-x" title="Cerrar">✕</button></div>
    <div class="iv-msgs" id="iv-msgs"></div>
    <form class="iv-f" id="iv-f"><input id="iv-in" type="text" autocomplete="off" placeholder="Escribe tu pregunta…"><button type="submit">➤</button></form>`;
  document.body.append(btn, win);
  const msgs = win.querySelector('#iv-msgs'), inp = win.querySelector('#iv-in');
  const poner = (html, quien) => { const d = document.createElement('div'); d.className = 'iv-m ' + quien; d.innerHTML = html; msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d; };
  const chips = () => `<div class="iv-chips">${IV.EJEMPLOS.map(e => `<button type="button" class="iv-preg" data-q="${esc(e)}">${esc(e)}</button>`).join('')}</div>`;
  let iniciado = false;
  function abrir(si){
    win.hidden = !si; btn.classList.toggle('on', si);
    if (si && !iniciado) { iniciado = true; poner(IV.AYUDA + chips(), 'bot'); }
    // La cartografía (mapa de suertes y pozos) se carga al abrir el chat para responder con áreas y pozos cercanos
    if (si && typeof frCargarMapa === 'function') frCargarMapa().catch(() => {});
    if (si) setTimeout(() => inp.focus(), 50);
  }
  function preguntar(txt){
    if (!txt.trim()) return;
    poner(esc(txt), 'yo');
    const espera = poner('<span class="iv-escribe"><i></i><i></i><i></i></span>', 'bot');
    let r; try { r = IV.responder(txt); } catch (e) { console.error(e); r = 'Tuve un problema leyendo los datos 😕. Intenta de otra forma.'; }
    setTimeout(() => { espera.innerHTML = r; msgs.scrollTop = msgs.scrollHeight; }, 250);
  }
  // El botón y la ventana se pueden arrastrar a cualquier parte; la posición se recuerda en este navegador
  // (en fracción de la pantalla, así se acomoda al cambiar el tamaño). Un toque sin arrastrar abre o cierra.
  const POS_KEY = 'comite-aps:iv-pos', POS_WKEY = 'comite-aps:iv-pos-win';
  const leerPos = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const ubicar = (el, p) => { if (!p) return; const r = el.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
    el.style.left = Math.max(4, Math.min(W - r.width - 4, p.x * W)) + 'px'; el.style.top = Math.max(4, Math.min(H - r.height - 4, p.y * H)) + 'px';
    el.style.right = 'auto'; el.style.bottom = 'auto'; };
  function arrastrable(el, asa, k){
    let ini = null, movido = false, hasta = 0;   // hasta: el clic que llega justo al soltar un arrastre no cuenta
    asa.addEventListener('pointerdown', e => { if (e.button > 0 || e.target.closest('button:not(.iv-fab), input')) return; const r = el.getBoundingClientRect(); ini = {x:e.clientX, y:e.clientY, l:r.left, t:r.top}; movido = false; asa.setPointerCapture(e.pointerId); });
    asa.addEventListener('pointermove', e => { if (!ini) return; const dx = e.clientX - ini.x, dy = e.clientY - ini.y;
      if (!movido && Math.hypot(dx, dy) < 6) return; movido = true; el.classList.add('iv-moviendo');
      ubicar(el, {x:(ini.l + dx) / window.innerWidth, y:(ini.t + dy) / window.innerHeight}); });
    asa.addEventListener('pointerup', () => { if (!ini) return; ini = null; el.classList.remove('iv-moviendo');
      if (movido) { hasta = Date.now() + 300; movido = false; const r = el.getBoundingClientRect(); try { localStorage.setItem(k, JSON.stringify({x:r.left / window.innerWidth, y:r.top / window.innerHeight})); } catch (e) {} } });
    asa.addEventListener('click', e => { if (Date.now() < hasta) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  }
  arrastrable(btn, btn, POS_KEY);
  arrastrable(win, win.querySelector('.iv-h'), POS_WKEY);
  const reubicar = () => { ubicar(btn, leerPos(POS_KEY)); if (window.innerWidth >= 760) ubicar(win, leerPos(POS_WKEY)); else { win.style.left = win.style.top = win.style.right = win.style.bottom = ''; } };
  reubicar(); window.addEventListener('resize', reubicar);
  btn.addEventListener('click', () => { abrir(win.hidden); if (!win.hidden) reubicar(); });
  win.querySelector('.iv-x').addEventListener('click', () => abrir(false));
  win.querySelector('.iv-borrar').addEventListener('click', () => { msgs.innerHTML = ''; poner(IV.AYUDA + chips(), 'bot'); inp.value = ''; inp.focus(); });
  win.querySelector('#iv-f').addEventListener('submit', e => { e.preventDefault(); preguntar(inp.value); inp.value = ''; });
  msgs.addEventListener('click', e => {
    const p = e.target.closest('.iv-preg'); if (p) { e.preventDefault(); preguntar(p.dataset.q); return; }
    const b = e.target.closest('.iv-ir'); if (!b) return;
    const d = b.dataset, chico = window.innerWidth < 760;
    if (d.ivMod) { if (chico) abrir(false); irA(d.ivMod); return; }
    if (d.ivProy) { const x = proyectos().find(y => y.id === d.ivProy); if (x) abrirPresentacion(x); return; }
    if (d.ivPr) { const x = protocolos().find(y => y.id === d.ivPr); if (x) abrirPresentacion(x, prDiapositivas(x), '🚨 ' + x.titulo); return; }
    if (chico) abrir(false);
    irA('aps');
    F.hac = d.ivHac; q('sel-hac').value = d.ivHac; q('sel-hac').className = 'fsel on'; estadoTabla = 'all'; render();
    const row = d.ivSue && [...q('lotes-tbody').querySelectorAll('tr')].find(r => r.dataset.sue === d.ivSue);
    if (row) { row.scrollIntoView({behavior:'smooth', block:'center'}); row.style.background = '#fff3cd'; setTimeout(() => row.style.background = '', 1800); }
  });
})();
