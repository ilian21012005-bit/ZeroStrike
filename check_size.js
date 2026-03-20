const fs = require('fs');
const fd = fs.openSync('d:/ZeroStrike/public/characters/char_att_0_gun.png', 'r');
const buffer = Buffer.alloc(24);
fs.readSync(fd, buffer, 0, 24, 0);
fs.closeSync(fd);
console.log('Width:', buffer.readUInt32BE(16), 'Height:', buffer.readUInt32BE(20));
