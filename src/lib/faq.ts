// Chatbot por opciones (RF6). Para agregar temas, solo edita este arreglo.
export interface Pregunta {
  id: string;
  pregunta: string;
  respuesta: string;
}
export interface Tema {
  id: string;
  titulo: string;
  emoji: string;
  preguntas: Pregunta[];
}

export const TEMAS: Tema[] = [
  {
    id: 'laptop',
    titulo: 'Laptop o PC',
    emoji: '💻',
    preguntas: [
      {
        id: 'lenta',
        pregunta: 'Mi computadora está muy lenta',
        respuesta:
          'Las causas más comunes son: poco espacio en disco (deja al menos 15% libre), muchos programas al iniciar, disco duro mecánico viejo o virus.\n\nPrueba: desinstala lo que no uses, desactiva programas de inicio y reinicia. Si sigue lenta, cambiar a un disco SSD suele hacerla hasta 5 veces más rápida.',
      },
      {
        id: 'calienta',
        pregunta: 'Se calienta mucho o el ventilador hace ruido',
        respuesta:
          'Casi siempre es polvo acumulado y pasta térmica seca. Usa la laptop sobre superficies duras (no en la cama ni en cobijas) para no tapar las rejillas.\n\nRecomendamos una limpieza interna con cambio de pasta térmica cada 6 a 12 meses.',
      },
      {
        id: 'mantenimiento',
        pregunta: '¿Cada cuánto debo darle mantenimiento?',
        respuesta:
          'Cada 6 meses si la usas diario o en lugares con polvo; cada 12 meses con uso ligero. Incluye limpieza interna, pasta térmica, revisión de ventiladores y de la salud del disco.',
      },
      {
        id: 'bateria',
        pregunta: 'La batería ya dura muy poco',
        respuesta:
          'Las baterías pierden capacidad con los ciclos de carga (normalmente a los 2–3 años). Evita dejarla al 100% conectada todo el tiempo y no la descargues hasta 0%.\n\nSi se infla o la carcasa se levanta, deja de usarla y tráela de inmediato: es un riesgo.',
      },
    ],
  },
  {
    id: 'celular',
    titulo: 'Celular o tablet',
    emoji: '📱',
    preguntas: [
      {
        id: 'mojado',
        pregunta: 'Se me mojó el celular',
        respuesta:
          'Apágalo de inmediato y no lo cargues. No uses secadora (el calor daña componentes) y el arroz no sirve de mucho.\n\nTráelo lo antes posible: entre más rápido se limpia la placa, más probabilidades hay de salvarlo.',
      },
      {
        id: 'carga',
        pregunta: 'No carga o carga muy lento',
        respuesta:
          'Prueba otro cable y otro cargador primero. Revisa el puerto con una linterna: la pelusa del bolsillo suele tapar el conector.\n\nNo lo limpies con objetos metálicos. Si sigue igual, puede ser el puerto o la batería.',
      },
      {
        id: 'pantalla',
        pregunta: 'Se rompió la pantalla',
        respuesta:
          'Si todavía funciona, ponle una mica o cinta para que no se sigan desprendiendo vidrios. Si aparecen manchas o líneas, el daño llegó al display y conviene cambiarla pronto.',
      },
    ],
  },
  {
    id: 'datos',
    titulo: 'Mis datos',
    emoji: '🔒',
    preguntas: [
      {
        id: 'respaldo',
        pregunta: '¿Debo respaldar antes de llevar mi equipo?',
        respuesta:
          'Sí, siempre que se pueda. Respalda fotos, documentos y contraseñas en la nube o en una USB. Aunque cuidamos tu información, algunas reparaciones (como cambio de disco o formateo) borran los datos.',
      },
      {
        id: 'contrasena',
        pregunta: '¿Tengo que dar mi contraseña?',
        respuesta:
          'Solo si el técnico necesita probar el sistema. Si prefieres, puedes quitar la contraseña antes de dejarlo y volver a ponerla al recogerlo.',
      },
    ],
  },
  {
    id: 'tecnifix',
    titulo: 'Sobre el servicio',
    emoji: '🛠️',
    preguntas: [
      {
        id: 'tiempo',
        pregunta: '¿Cuánto tarda una reparación?',
        respuesta:
          'El diagnóstico suele estar en 24–48 horas. Una limpieza o mantenimiento, 1–2 días. Si hay que pedir una pieza, depende del proveedor; la fecha estimada aparece en tu ficha.',
      },
      {
        id: 'presupuesto',
        pregunta: '¿Me cobran sin avisarme?',
        respuesta:
          'No. Después del diagnóstico verás el presupuesto en tu ficha y el técnico espera a que lo apruebes desde la app antes de reparar.',
      },
      {
        id: 'garantia',
        pregunta: '¿Las reparaciones tienen garantía?',
        respuesta:
          'Sí. Los días de garantía aparecen en tu ficha una vez entregado el equipo. Conserva tu folio: con él hacemos válida la garantía.',
      },
      {
        id: 'estados',
        pregunta: '¿Qué significa cada estado?',
        respuesta:
          '• Recibido: llegó al taller.\n• En diagnóstico: buscamos la falla.\n• En mantenimiento: lo estamos reparando.\n• Listo para entrega: ya puedes recogerlo.\n• Entregado: se lo llevaste. ¡Gracias!',
      },
    ],
  },
];
