use lavetOnline;
db.tiposCobro.find({}, {nombre: 1, descripcion: 1, estado: 1}).pretty();
