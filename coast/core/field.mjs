// The numbers for Kimi, Sunny, Kiki Dee and Oscar carry over from the first
// Grand Prix. The rest of the paddock also comes from Kimi's family tree.
// Paint is specified in sRGB. Order doubles as the graphics atlas index.
export const FIELD = [
  { name: 'Kimi', no: '77', plate: 'KIMI 77', colors: ['FFF6E5', '32241B', 'A5CFBD', 'EFA2AF'] },
  { name: 'Sunny', no: '17', plate: 'SUNTAO', colors: ['FFC550', '312216', 'FFF1BC', 'F56927'] },
  { name: 'Kiki Dee', no: '22', plate: 'KIKI 22', colors: ['ED8997', '461E33', 'FFEFD2', 'F25150'] },
  { name: 'Tao Tao', no: '11', plate: 'TAO 11', colors: ['ADCFE4', '153453', 'F3F0DE', 'D85638'] },
  { name: 'Bravo', no: '46', plate: 'BRAVO', colors: ['E26936', '291D17', 'F6D681', 'FC9752'] },
  { name: 'Dee Dee', no: '33', plate: 'DBL 33', colors: ['B5D493', '19382F', 'F4F1BE', 'EEA346'] },
  { name: 'Diesel', no: '26', plate: 'DIESEL', colors: ['C6C1BE', '28252E', 'E8E5E1', '9B69D9'] },
  { name: 'Oscar', no: '77', plate: 'OSCAR', colors: ['C9F1DF', '29282C', 'ECEAE3', '9DD8C9'] },
];

// Physics, pit crews, the HUD and the renderer must agree on each slot.
// Human car first, then the pole sitter. Oscar appears in Time Trial.
export const CARS = Object.freeze([0, 1, 3, 2, 5, 4, 6]);
