// Novela de muestra que se crea la primera vez (si la estantería está vacía), para ver cómo se escribe
window.EJEMPLO = {
  titulo: 'La librería de la lluvia',
  subtitulo: 'Novela de muestra',
  autor: 'Novelario',
  meta: { dedicatoria: 'Para quien siempre creyó en esta historia.', tapa: '#2f4a3a', 'tapa-dibujo': 'marco', lomo: 'bandas' },
  texto: `%% Esto es una nota para ti: se ve aquí, pero nunca en el libro. Bórrala cuando quieras. %%

# El comienzo

:::epigrafe Proverbio de librero
«Todo libro guarda otro dentro, esperando a que alguien lo abra.»
:::

La lluvia llevaba tres días cayendo sobre Madrid cuando Elena empujó la puerta de la librería. El timbre sonó con ese tintineo cansado que había oído mil veces, y el olor a papel viejo la envolvió como un abrigo.

—Llegas tarde —murmuró Samuel sin levantar la vista del libro.

—El metro estaba parado —se excusó ella—. Como siempre, por otra parte.

—¿Has traído lo que te pedí?

Elena dudó un instante. *Si se lo doy, ya no habrá vuelta atrás*, pensó. Pero las manos le temblaban demasiado para seguir fingiendo, y el sobre, arrugado de tanto apretarlo dentro del bolsillo, ya no podía esconderse en ningún sitio.

—Sí. Aquí lo tienes —dijo al fin, tendiéndoselo—. Pero antes tienes que prometerme una cosa.

—Dime.

—Que no lo leerás hasta que yo me haya ido.

Samuel sonrió, pero no contestó. Dejó el sobre encima del mostrador, junto a la taza de café frío, y volvió a su lectura como si nada hubiera pasado. Elena conocía esa sonrisa: era la misma que ponía cuando alguien le preguntaba el precio de un libro que no pensaba vender.

***

Al día siguiente, el sol había vuelto a salir. Samuel abrió la persiana a las diez en punto, barrió la acera, colocó la mesa de saldos y, solo entonces, se permitió mirar el sobre. Dentro, escrita con una letra apresurada, había una carta:

> Querido Samuel: si estás leyendo esto, es que ya no estoy. No me busques. Lo que necesitas saber está en el tercer estante, detrás de los diccionarios que nadie compra.

Leyó la carta tres veces antes de atreverse a doblarla. Fuera, las campanas daban las doce.

# Lo que había detrás de los diccionarios
## Donde Samuel descubre que nunca hay que fiarse de un estante ordenado

—No puede ser —susurró—. No puede ser.

Detrás de los diccionarios había un cuaderno de tapas verdes, atado con una cinta. En la primera página, alguien había dibujado un plano de la librería con una cruz roja junto al almacén.

Samuel salió a la calle sin abrigo. Un desconocido le sujetó del brazo.

—¿Está usted bien?

—Sí, sí… Gracias —respondió, aunque no lo estaba.

Y echó a andar, con la sensación de que, a partir de ese momento, todo lo que había conocido era «una mentira muy bien contada».
`,
};
if (window.LANG !== 'es') Object.assign(window.EJEMPLO, {
  titulo: 'The Bookshop in the Rain',
  subtitulo: 'Sample novel',
  meta: { ...window.EJEMPLO.meta, dedicatoria: 'To those who always believed in this story.' },
  texto: `%% This is a note for you: you see it here, but never in the book. Delete it whenever you like. %%

# The beginning

:::epigrafe Bookseller's proverb
“Every book keeps another one inside, waiting for someone to open it.”
:::

It had been raining over Madrid for three days when Elena pushed the door of the bookshop. The bell gave that tired tinkle she had heard a thousand times, and the smell of old paper wrapped around her like a coat.

—You're late —murmured Samuel, without looking up from his book.

—The underground had stopped —she said—. As always, for that matter.

—Did you bring what I asked for?

Elena hesitated. *If I give it to him, there will be no way back*, she thought. But her hands were shaking too much to go on pretending, and the envelope, crumpled in her pocket, could no longer be hidden anywhere.

—Yes. Here it is —she said at last, holding it out—. But first you have to promise me something.

—Tell me.

—That you won't read it until I'm gone.

Samuel smiled, but gave no answer. He left the envelope on the counter, next to the cup of cold coffee, and went back to his reading as if nothing had happened. Elena knew that smile: it was the one he wore when someone asked the price of a book he had no intention of selling.

***

The next day the sun was out again. Samuel raised the shutter at ten sharp, swept the pavement, set out the bargain table and, only then, allowed himself to look at the envelope. Inside, in hurried handwriting, there was a letter:

> Dear Samuel: if you are reading this, I am no longer here. Do not look for me. What you need to know is on the third shelf, behind the dictionaries nobody buys.

He read the letter three times before he dared to fold it. Outside, the bells were striking twelve.

# What was behind the dictionaries
## In which Samuel learns never to trust a tidy shelf

—It can't be —he whispered—. It can't be.

Behind the dictionaries there was a notebook with green covers, tied with a ribbon. On the first page someone had drawn a map of the bookshop, with a red cross next to the storeroom.

Samuel went out without a coat. A stranger held him by the arm.

—Are you all right?

—Yes, yes… Thank you —he answered, although he was not.

And he walked on, with the feeling that, from that moment, everything he had known was “a very well told lie”.
`,
});
