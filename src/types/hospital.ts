export type MediaType = 'image' | 'video';

export type SingleMediaSlot =
  | 'logo'
  | 'gate'
  | 'room_reception'
  | 'room_emergency'
  | 'room_pharmacy'
  | 'room_doctor'
  | 'doctor_wahid'
  | 'doctor_mujassim'
  | 'room_lab'
  | 'room_operation'
  | 'room_icu'
  | 'hero';

export type UploadTargetSlot = SingleMediaSlot | 'gallery';

export type GalleryRoomCategory =
  | 'gate'
  | 'reception'
  | 'emergency'
  | 'pharmacy'
  | 'lab'
  | 'operation'
  | 'icu'
  | 'doctors';

export interface MediaAsset {
  id: string;
  url: string;
  type: MediaType;
  label?: string;
  roomCategory?: GalleryRoomCategory;
  isDefault?: boolean;
  isUploaded?: boolean;
  uploadedAt?: string;
  fileSize?: number;
}

export interface HospitalMediaManifest {
  slots: Partial<Record<SingleMediaSlot, MediaAsset>>;
  gallery: MediaAsset[];
}

export interface DoctorProfile {
  id: 'wahid' | 'mujassim';
  slot: SingleMediaSlot;
  name: string;
  role: string;
  qualification?: string;
  phone: string;
  displayPhone: string;
  phoneHref: string;
  whatsappHref: string;
  floor: string;
  defaultObjectPosition: string;
}

export interface RoomDefinition {
  id: string;
  slot: SingleMediaSlot;
  title: string;
  floor: string;
  floorId: 'ground' | 'first' | 'second';
  showInGrid?: boolean;
}

export interface FloorDefinition {
  id: 'ground' | 'first' | 'second';
  code: 'G' | '1' | '2';
  levelNumber: string;
  label: string;
  spaces: Array<{
    name: string;
    detail?: string;
    targetRoomId?: string;
    targetSection?: string;
  }>;
}

export interface AdminSlotGroup {
  groupTitle: string;
  items: Array<{
    number: string;
    slot: UploadTargetSlot;
    label: string;
    isMulti?: boolean;
    imageOnly?: boolean;
  }>;
}

export const HOSPITAL_INFO = {
  shortName: 'ALEX',
  fullName: 'Alex Multi-Speciality Hospital',
  subtitle: 'MULTI-SPECIALITY HOSPITAL',
  address: 'Village Sorkha, Sector 115, Noida',
  emergencyLabel: '24x7 Emergency Care',
  primaryPhone: '7048979768',
  secondaryPhone: '8376002751',
  directionsUrl:
    'https://www.google.com/maps/search/?api=1&query=Alex+Multi-Speciality+Hospital+Village+Sorkha+Sector+115+Noida',
  uploadedEntrancePhoto:
    '/assets/aistudio/798018699_1061638856468838_7123495480613902750_n_ce2e316e.jpg',
  uploadedBuildingPhoto:
    '/assets/aistudio/797035404_1076038531580303_6239859802111946566_n_b67ec998.jpg',
  uploadedDrMujassimPhoto:
    '/assets/aistudio/Meta_AI_dr_mujassim_20261218_213723_39128db4.jpg',
  uploadedDrWahidPhoto:
    '/assets/aistudio/Meta_AI_975352001_1468978982072654_6358649011957126931_n_20261220_132508_13e8dee1.webp',
} as const;

export const DOCTORS: DoctorProfile[] = [
  {
    id: 'wahid',
    slot: 'doctor_wahid',
    name: 'Dr. Wahid',
    qualification: 'MBBS',
    role: 'General Physician',
    phone: '8376002751',
    displayPhone: '+91 8376002751',
    phoneHref: 'tel:+918376002751',
    whatsappHref: 'https://wa.me/918376002751',
    floor: 'First Floor',
    defaultObjectPosition: 'center top',
  },
  {
    id: 'mujassim',
    slot: 'doctor_mujassim',
    name: 'Dr. Mujassim',
    role: 'Director',
    phone: '7048979768',
    displayPhone: '+91 7048979768',
    phoneHref: 'tel:+917048979768',
    whatsappHref: 'https://wa.me/917048979768',
    floor: 'First Floor',
    defaultObjectPosition: 'center 18%',
  },
];

export const ROOMS: RoomDefinition[] = [
  {
    id: 'reception',
    slot: 'room_reception',
    title: 'Reception',
    floor: 'Ground Floor',
    floorId: 'ground',
    showInGrid: true,
  },
  {
    id: 'emergency',
    slot: 'room_emergency',
    title: 'Emergency 24x7',
    floor: 'Ground Floor',
    floorId: 'ground',
    showInGrid: true,
  },
  {
    id: 'pharmacy',
    slot: 'room_pharmacy',
    title: 'Pharmacy',
    floor: 'Ground Floor',
    floorId: 'ground',
    showInGrid: true,
  },
  {
    id: 'lab',
    slot: 'room_lab',
    title: 'Lab',
    floor: 'First Floor',
    floorId: 'first',
    showInGrid: true,
  },
  {
    id: 'operation',
    slot: 'room_operation',
    title: 'Operation Room',
    floor: 'Second Floor',
    floorId: 'second',
    showInGrid: true,
  },
  {
    id: 'icu',
    slot: 'room_icu',
    title: 'ICU',
    floor: 'Second Floor',
    floorId: 'second',
    showInGrid: true,
  },
  {
    id: 'doctor_room',
    slot: 'room_doctor',
    title: 'Doctor Room',
    floor: 'First Floor',
    floorId: 'first',
    showInGrid: false,
  },
];

export const FLOORS: FloorDefinition[] = [
  {
    id: 'ground',
    code: 'G',
    levelNumber: '01',
    label: 'Ground Floor',
    spaces: [
      { name: 'Reception', targetRoomId: 'reception' },
      { name: 'Emergency', detail: '24x7', targetRoomId: 'emergency' },
      { name: 'Pharmacy', targetRoomId: 'pharmacy' },
    ],
  },
  {
    id: 'first',
    code: '1',
    levelNumber: '02',
    label: 'First Floor',
    spaces: [
      { name: 'Doctor Room', targetRoomId: 'doctor_room' },
      { name: 'Dr. Wahid Room', detail: 'MBBS · General Physician', targetSection: '#doctors' },
      { name: 'Dr. Mujassim Room', detail: 'Director', targetSection: '#doctors' },
      { name: 'Lab', targetRoomId: 'lab' },
    ],
  },
  {
    id: 'second',
    code: '2',
    levelNumber: '03',
    label: 'Second Floor',
    spaces: [
      { name: 'Operation Room', targetRoomId: 'operation' },
      { name: 'ICU', targetRoomId: 'icu' },
    ],
  },
];

export const ADMIN_SLOT_GROUPS: AdminSlotGroup[] = [
  {
    groupTitle: 'BRANDING',
    items: [
      { number: '0', slot: 'logo', label: 'Hospital Logo (Header, Footer, Admin)', imageOnly: true },
    ],
  },
  {
    groupTitle: 'GROUND FLOOR',
    items: [
      { number: '1', slot: 'gate', label: 'Main Gate / Building' },
      { number: '2', slot: 'room_reception', label: 'Reception' },
      { number: '3', slot: 'room_emergency', label: 'Emergency 24x7' },
      { number: '4', slot: 'room_pharmacy', label: 'Pharmacy' },
    ],
  },
  {
    groupTitle: 'FIRST FLOOR',
    items: [
      { number: '5', slot: 'room_doctor', label: 'Doctor Room' },
      { number: '6', slot: 'doctor_wahid', label: 'Dr. Wahid Room' },
      { number: '7', slot: 'doctor_mujassim', label: 'Dr. Mujassim Room' },
      { number: '8', slot: 'room_lab', label: 'Lab' },
    ],
  },
  {
    groupTitle: 'SECOND FLOOR',
    items: [
      { number: '9', slot: 'room_operation', label: 'Operation Room' },
      { number: '10', slot: 'room_icu', label: 'ICU' },
    ],
  },
  {
    groupTitle: 'EXTRA',
    items: [
      { number: '11', slot: 'hero', label: 'Hero / Main Screen' },
      { number: '12', slot: 'gallery', label: 'Gallery (many photos/videos)', isMulti: true },
    ],
  },
];

export const SINGLE_SLOT_LABELS: Record<SingleMediaSlot, string> = {
  logo: 'Hospital Logo',
  gate: 'Main Gate / Building',
  room_reception: 'Reception',
  room_emergency: 'Emergency 24x7',
  room_pharmacy: 'Pharmacy',
  room_doctor: 'Doctor Room',
  doctor_wahid: 'Dr. Wahid Room',
  doctor_mujassim: 'Dr. Mujassim Room',
  room_lab: 'Lab',
  room_operation: 'Operation Room',
  room_icu: 'ICU',
  hero: 'Hero / Main Screen',
};

export const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
export const ALLOWED_ACCEPT_ATTR = 'image/jpeg,image/png,image/webp,video/mp4';
export const ALLOWED_LOGO_ACCEPT_ATTR = 'image/jpeg,image/png,image/webp';
