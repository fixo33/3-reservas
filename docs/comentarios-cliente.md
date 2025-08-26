Publicación del cliente:


¡Hola comunidad! 👋


Estamos buscando a alguien con experiencia en IA + n8n que pueda ayudarnos a crear un agente autónomo de reservas para integrarlo en nuestro flujo de trabajo.




🚀 ¿Qué necesitamos que haga el agente?​


Recibir y gestionar consultas de clientes por WhatsApp.


Consultar la información de actividades solicitadas (disponibilidad, precios, detalles).


Comunicarse directamente con proveedores para confirmar o preguntar por la actividad.


Tomar decisiones autónomas en el proceso de reserva (confirmaciones, mensajes de seguimiento, etc.).


Gestionar pagos: recibir un comprobante, validarlo y confirmar que la reserva queda completada.


🎯 Perfil que buscamos​


Experiencia demostrable con n8n (integraciones avanzadas y automatización).


Conocimientos en integraciones de IA (LLMs, agentes autónomos, prompts, etc.).


Experiencia con APIs de WhatsApp Business / Twilio / similares.


Habilidad para diseñar un flujo que sea escalable y robusto.



Comentarios del cliente:

Normalmente hay un proceso bien definido. Alguien escribe al WhatsApp, por ejemplo, y pregunta por una actividad en concreto o por alguna que se le pueda asemejar. Es decir, oye, necesito reservar esta actividad, ¿no? Normalmente dan poquitos datos de sobre qué es la actividad, o sea, que habría que hacer una verificación de, oye, ¿es esta? Y luego hay otro paso, que es que alguien quiere algo por tal, y hay que darle opciones. Pero bueno, vamos a la parte en la que quiere la actividad, ¿vale? En cuanto ya sabemos que quiere la actividad, pregunta sobre diferentes detalles. Oye, ¿se puede esto, etcétera? Pues más o menos te diría que el 80% se responde fácilmente y el 20% hay que escribir al proveedor. Entonces, oye, hay que hacer ese manejo de escribir al proveedor. Ese proveedor le sabemos porque en base a las actividades que él tiene dentro, que pueda gestionar autónomamente, pues va a haber una lista de actividades que pueda gestionar autónomamente. Entonces, vamos a tener los números de WhatsApp de los proveedores. Entonces, dentro de ese proceso, pues, oye, pregunto y tal y cual. Vale, genial, me gustaría reservar. Oye, o se te va diciendo todo el rato, oye, para reservar sería este dato, etcétera, etcétera. Entonces, como te he dicho, como he respondido, ¿no? Podríamos generar un link de Stripe automático, pero sobre todo las reservas van o bien por Visum o bien por transferencia. Por lo tanto, hay que pedirle un comprobante, chequear ese comprobante, y cuando se chequea ese comprobante, se envían dos mails. Uno al proveedor de su reserva confirmada, un WhatsApp al proveedor también de su reserva confirmada, y un email al cliente como que ha reservado. Incluso, también al WhatsApp, se le dice, oye, está confirmada tu reserva tal día tal, te he enviado un mail, revísalo, etcétera.


Todo para probarlo sobre un plano imaginario y luego ponerlo online


Cuestionario del alcance:


🔹 1. Sobre la comunicación con clientes

¿Qué plataforma de WhatsApp usas actualmente? (Oficial API de WhatsApp Business, Twilio, etc.)


Ahora usamos WhatsApp business normal, sin api ni nada, lo gestiona una persona


¿Deseas que el agente se integre con un número nuevo o con el que ya usas para clientes?


Pues habría que probar en uno nuevo, pero luego se integraría con el que tenemos y sería una persona que revisaría todo lo que está respondiendo etc


¿Qué tipo de mensajes recibes normalmente? (Preguntas abiertas, selección de actividades, reservas directas).


Tengo conversaciones que puedes ver, preguntas de todo tipo, muchas veces hay que preguntar al proveedor porque es muy específico, pero otras viene en la ficha solo que no la leen




🔹 2. Sobre la información de actividades

¿Tienes una base de datos o sistema donde ya esté la disponibilidad, precios y detalles de las actividades?


Si, base de datos con actividades, datos de ellas y del proveedor como su WhatsApp etc, pero para hacer pruebas lo haríamos muy controlado con x actividades


¿En qué formato se encuentra esa información? (Excel, Google Sheets, base SQL, sistema propio, web scraping).

pues podríamos tenerlo en lo que se necesite, ahora mismo todo está en una plataforma la BBDD pero habría que probar con una X que sirva 

¿Con qué frecuencia se actualiza esa información?


¿Necesitas que el bot consulte varios proveedores o solo uno?

Cada actividad tiene su proveedor asociado, las cosas que no sepa responder irán a consultar al proveedor 


🔹 3. Sobre los proveedores

¿Los proveedores tienen API, correo, WhatsApp o algún sistema para confirmar disponibilidad?


WhatsApp sobre todo o teléfono llamada


¿Necesitas que el bot se comunique con ellos de forma automática o solo deje una tarea para tu equipo?


Automática, que les escriba por WhatsApp


¿Hay proveedores que requieren pasos manuales que el bot no pueda cubrir?


Muy pocos o ninguno 




🔹 4. Sobre pagos

¿Qué métodos de pago aceptas? (Transferencia bancaria, PayPal, Stripe, criptomonedas, etc.)


Transferencia, BIZUM en este caso

podríamos ver si puede generar links de pago de stripe automaticos 

¿Quieres que el bot valide automáticamente un comprobante (ej. captura de pantalla) o solo confirmar que se recibió?

Si, validar con el importe etc


¿Necesitas integración con pasarela de pago (Stripe, MercadoPago, PayPal) para hacer cobros directos?


No hace falta, pero se puede ver que haga por stripe links de pago automaticos


¿Qué validaciones mínimas quieres que haga el bot antes de confirmar la reserva?


Pues que revise el comprobante o la captura


🔹 5. Sobre decisiones autónomas del agente

¿Hasta qué nivel de autonomía quieres darle al bot?


Solo recopilar datos y pasarlos a tu equipo.


Confirmar disponibilidad y precios.


Confirmar reservas y enviar comprobantes.


¿Quieres que tenga un sistema de escalamiento a humano si no entiende algo o hay un problema?


Si

¿Deseas que guarde un historial de conversaciones y reservas para seguimiento?

SI


🔹 6. Sobre escalabilidad y robustez

¿Esperas un volumen alto de consultas (100, 500, 1000+ al mes)?

Pues unas 500 al principio seguro


¿Necesitas un panel de control para ver todas las reservas en tiempo real?

CLARO

¿Quieres métricas/reportes automáticos (número de reservas, pagos recibidos, disponibilidad usada)?

Si


¿Requieres un sistema multilingüe (ej. español/inglés)?

Si

¿Quieres que se pueda entrenar la IA con tus FAQs y reglas de negocio específicas?

Si


🔹 7. Sobre integraciones adicionales

¿Deseas que se integre con tu CRM actual (si tienes uno)?

NO

¿Quieres que las reservas se registren en Google Calendar, Notion, Trello u otra herramienta de gestión?

NO


¿Quieres conexión con correo electrónico además de WhatsApp?

si, para enviar comprobantes de reserva 


🔹 8. Sobre mantenimiento y evolución

¿Quién gestionará la plataforma (n8n, APIs, etc.) después de la entrega?

una persona de nuestro equipo o un mantenimiento básico 

¿Necesitas un dashboard de configuración para cambiar precios, actividades o mensajes sin depender de un programador?

si, aunque será la bbdd la que se cambia no el bot, cambian los contextos no los procesos 

¿Quieres que el flujo sea fácil de extender en el futuro (ej. agregar nuevos proveedores, idiomas, métodos de pago)?

Si  