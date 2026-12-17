// Todo el contenido de la web actual (latabernamianka.com), transcrito de sus
// páginas y de las imágenes de la carta y de los menús cerrados.

export const info = {
  nombre: 'Taberna Mianka',
  razonSocial: 'Taberna Mianka SL',
  claim: 'Bar y Grill en Valladolid',
  desde: 1987,
  renovacion: 2023,
  direccion: 'Paseo del Renacimiento, 4',
  cp: '47010',
  ciudad: 'Valladolid',
  barrio: 'La Rondilla, junto al Pisuerga',
  telefonos: [
    { label: 'Móvil', value: '670 915 109', href: 'tel:+34670915109' },
    { label: 'Fijo', value: '983 338 275', href: 'tel:+34983338275' },
  ],
  email: 'tabernamiankava@gmail.com',
  instagram: { handle: '@tabernamiankavalladolid', url: 'https://www.instagram.com/tabernamiankavalladolid' },
  maps: 'https://www.google.com/maps/search/?api=1&query=Taberna+Mianka+Paseo+del+Renacimiento+4+Valladolid',
  // La web actual no publica horario: se deja preparado para rellenar.
  horario: null,
  intro:
    'Disfruta de nuestras delicias culinarias, que van desde las famosas patatas remolino a las tradicionales tostas del Mianka, las ruletas para compartir, las raciones para chuparse los dedos, los cachopos elaborados para compartir… y finaliza con la famosa tarta de queso o los helados de Baonza.',
  cifras: [
    { valor: 100000, prefijo: '+', sufijo: '', label: 'Clientes satisfechos' },
    { valor: 'anios', prefijo: '', sufijo: '', label: 'Años de experiencia' },
    { valor: 50, prefijo: '', sufijo: '', label: 'Especialidades' },
  ],
};

export const historia = [
  {
    anio: '1987',
    titulo: 'Carmen y Ángel abren el bar',
    texto: 'En Valladolid, a dos pasos del Pisuerga, nace un bar de barrio con vocación de casa.',
  },
  {
    anio: 'Los 90',
    titulo: 'Tostas y patatas remolino',
    texto: 'Las tostas y las patatas remolino se hacen famosas en toda la ciudad. Venir al Mianka es venir a por ellas.',
  },
  {
    anio: 'Después',
    titulo: 'Ruletas, raciones y terraza',
    texto: 'Llegan las ruletas para compartir, las raciones y una terraza cubierta junto al río Pisuerga.',
  },
  {
    anio: '2023',
    titulo: 'Nace Taberna Mianka',
    texto: 'Carmen y Ángel se jubilan y una nueva generación toma el relevo, con el orgullo de mantener la tradición.',
  },
  {
    anio: 'Hoy',
    titulo: 'Lo de siempre, y más',
    texto: 'Las tostas y las remolino de siempre, y ahora también cachopos, carnes, tacos de bacalao, nuevas tostas y menús. Porque cada bocado es una celebración.',
  },
];

// Precios con coma decimal, tal y como se muestran.
export const carta = [
  {
    id: 'barra',
    titulo: 'Especialidades de barra',
    nota: 'Consultar alérgenos con el servicio.',
    platos: [
      { n: 'Tostas Mianka', d: 'Elige en barra la que más te apetezca. Cada día son diferentes.', p: '3,50' },
      { n: 'Tosta de bacalao gratinado', d: '¡Espectacular!', p: '4,30' },
    ],
  },
  {
    id: 'ensaladas',
    titulo: 'Ensaladas',
    platos: [
      { n: 'Ensalada Mianka', d: 'Tartar de tomate, burrata tipo Puglia, nuez, aceite de albahaca, brotes verdes y pesto casero.', p: '15' },
      { n: 'Ensalada templada', d: 'Medallón de queso de cabra a la plancha con cecina de León, cebolla caramelizada, brotes verdes y nueces.', p: '14' },
      { n: 'Ensalada de pollo, miel y mostaza', d: 'Combinación deliciosa de dulce y salado.', p: '14' },
    ],
  },
  {
    id: 'tierra',
    titulo: 'De la tierra',
    platos: [
      { n: 'Papas remolino', d: 'Las de siempre.', p: '6', star: true },
      { n: 'Los croquetones', d: 'Caseros de jamón ibérico y cecina. Pregunta por nuestras variedades. Unidad / ración de 8 uds.', p: '2 / 15' },
      { n: 'Morcilla de Cigales', d: 'Hecha a la plancha.', p: '12' },
      { n: 'Chorizo a la sidra', d: '', p: '5,90' },
      { n: 'Torreznitos de Soria', d: 'Insuflados en el horno y fritos después. ¡Extra crujientes!', p: '9' },
      { n: 'Setas Mianka', d: 'A la plancha con AOVE, ajo, perejil y virutas de jamón.', p: '12' },
      { n: 'Oreja brava', d: 'Con su costra crujiente.', p: '8,90' },
    ],
  },
  {
    id: 'mar',
    titulo: 'Del mar',
    platos: [
      { n: 'Mejillones tigre caseros', d: 'Unidad / ración de 8 uds.', p: '2 / 15' },
      { n: 'Rabas del Cantábrico', d: 'Con nuestro rebozado casero.', p: '15' },
      { n: 'Gambones flambeados', d: 'Con un majado de ajo, cayena y perejil, flambeados con coñac.', p: '14' },
      { n: 'Chipirones dos texturas', d: 'Con mayonesa de ajo asado.', p: '14,50' },
      { n: 'Tortilla de bacalao', d: 'De bacalao y patata paja con pimentón de la Vera.', p: '11' },
      { n: 'Volandeiras a la plancha', d: 'Con su majado de ajo y perejil.', p: '15' },
      { n: 'Gambas al ajillo', d: 'En cazuela de barro.', p: '11,50' },
    ],
  },
  {
    id: 'ruletas',
    titulo: 'Ruletas',
    nota: 'Recomendadas para 3 personas.',
    platos: [
      { n: 'Ruleta Mianka', d: 'Lacón, croquetones, rabas del Cantábrico, setas, alitas de pollo, chorizo frito y tigres.', p: '42', star: true },
      { n: 'Ruleta del Mar', d: 'Langostinos salvajes, navajas, volandeiras y chipirones.', p: '44' },
    ],
  },
  {
    id: 'carnes',
    titulo: 'Nuestras carnes',
    platos: [
      { n: 'Hamburguesa de entraña', d: 'Patty de 180 g de carne madurada de vaca vieja, bacon crujiente, queso cheddar inglés ahumado, mermelada de bacon y cebolla caramelizada.', p: '13,50' },
      { n: 'Entrecot', d: 'Con patatas fritas caseras y ensalada mixta.', p: '16' },
      { n: 'Carpaccio de vaca vieja', d: 'Con AOVE, polvo de pistacho y helado de queso artesano.', p: '12' },
      { n: 'Cachopo de taberna para dos', d: 'Jamón, pimientos caramelizados y crema de queso Valdeón · o cecina, cebolla caramelizada y queso semicurado.', p: '29,50', star: true },
      { n: 'Menú Sidrería', d: 'Precio por persona, mínimo 2 personas. Chuletón de 800 g con patatas fritas caseras y parrillada de verduras. Incluye botella de Ribera del Duero tinto roble, postre y café.', p: '39' },
    ],
  },
  {
    id: 'huevos',
    titulo: 'Huevos rotos camperos',
    platos: [
      { n: 'Con bacalao', d: '', p: '12' },
      { n: 'Con jamón', d: '', p: '11' },
      { n: 'Con cecina de León', d: '', p: '11' },
      { n: 'Con jijas', d: '', p: '11' },
      { n: 'Con morcilla de Cigales', d: '', p: '11' },
      { n: 'Con gambas al ajillo', d: '', p: '11' },
      { n: 'Con torreznitos', d: '', p: '11' },
    ],
  },
  {
    id: 'pescado',
    titulo: 'Pescado',
    platos: [{ n: 'Bacalao gratinado', d: 'Con bechamel y queso Valdeón.', p: '12' }],
  },
  {
    id: 'cuchareo',
    titulo: 'Cuchareo',
    platos: [
      { n: 'Cocido completo', d: 'Tres vuelcos, pan, vino de la casa o agua y postre incluido. Todos los jueves de invierno, o por encargo (mínimo 4 personas).', p: '16,90' },
      { n: 'Fabada asturiana', d: 'Fabe asturiana con compango ahumado. Pan y postre incluido. Por encargo, mínimo 4 personas.', p: '20' },
    ],
  },
  {
    id: 'postres',
    titulo: 'Postres',
    platos: [
      { n: 'Tarta casera de queso', d: 'Aviso importante: no podrás controlar tu gula.', p: '5,80', star: true },
      { n: 'Tarta casera de praliné de pistacho', d: '', p: '6,60' },
      { n: 'Tarta casera de Nutella', d: '', p: '5,80' },
      { n: 'Helados artesanos', d: 'Leche helada, nata con piñones, turrón y chocolate.', p: '5,20' },
    ],
  },
];

export const suplementos = [
  { n: 'Servicio de cubierto (pan)', p: '1,00' },
  { n: 'Servicio en terraza, por ración', p: '0,50' },
  { n: 'Servicio en terraza, por bebida', p: '0,30' },
];

export const menus = [
  {
    id: 'chuleton',
    kicker: 'Para compartir',
    titulo: 'Menú Chuletón',
    precio: '39',
    unidad: '€ / pax',
    incluye: ['Chuletón de 1.200 g', 'Ensalada mixta', 'Patatas fritas caseras', 'Copa de vino, cerveza o refresco', 'Café'],
  },
  {
    id: 'entrecot',
    kicker: 'El de diario',
    titulo: 'Menú Entrecot',
    precio: '16',
    unidad: '€',
    incluye: ['Entrecot de más de 200 g', 'Ensalada mixta', 'Patatas fritas caseras', 'Copa de vino, cerveza o refresco'],
  },
  {
    id: 'sidreria',
    kicker: 'Para dos',
    titulo: 'Menú Sidrería',
    precio: '39',
    unidad: '€ / pax',
    incluye: [
      'Tortilla de bacalao',
      'Chuletón de 1.200 g con patatas caseras y ensalada',
      'Botella de Dorivm roble (Ribera del Duero)',
      'Cafés y postre a compartir',
    ],
  },
  {
    id: 'burger',
    kicker: 'Todos los jueves',
    titulo: 'Jueves de Hamburguesas',
    precio: '15,70',
    unidad: '€ / pax',
    incluye: [
      '2 hamburguesas especiales de entraña de vaca vieja (200 g) en pan brioche de mantequilla',
      'Mermelada casera de bacon, cheddar ahumado y bacon crujiente',
      'Patatas fritas caseras',
      '2 cervezas a elegir',
      'De postre te invitamos a una ración de tarta de queso',
    ],
  },
];
