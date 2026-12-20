/** The coloured VLANs of the tower. Every VLAN has a colour AND a shape and a number, so colour is never the only cue. */
export interface Vlan { id: number; name: string; color: number; css: string; shape: '●' | '■' | '▲' | '◆' | '○'; door: string; socket: string }
export const VLANS: Vlan[] = [
  { id: 1, name: 'ברירת מחדל', color: 0x9aa3b5, css: '#9aa3b5', shape: '○', door: '', socket: '' },
  { id: 10, name: 'מנהלים', color: 0x3ddc84, css: '#3ddc84', shape: '●', door: 'a', socket: 'A' },
  { id: 20, name: 'עובדים', color: 0x35c8ff, css: '#35c8ff', shape: '■', door: 'b', socket: 'B' },
  { id: 30, name: 'אורחים', color: 0xff6fb5, css: '#ff6fb5', shape: '▲', door: 'c', socket: 'C' },
  { id: 99, name: 'ניהול', color: 0xffd23d, css: '#ffd23d', shape: '◆', door: 'd', socket: 'D' },
];
export const vlanById = (id: number): Vlan => VLANS.find((v) => v.id === id) ?? VLANS[0];
export const vlanOfDoor = (ch: string): Vlan | undefined => VLANS.find((v) => v.door === ch);
export const vlanOfSocket = (ch: string): Vlan | undefined => VLANS.find((v) => v.socket === ch);
/** Can a body of this VLAN pass a door of that VLAN? Only the same VLAN passes (that is the whole idea). */
export const canPass = (body: number, door: number): boolean => body === door;
