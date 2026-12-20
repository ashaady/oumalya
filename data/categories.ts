export interface CategoryItem {
  id: string;
  name: string;
  label?: string;
  icon?: string;
  image?: string;
  defaultSizes?: string[];
  isDefault?: boolean;
  available?: boolean;
}

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  {
    id: 'abayas',
    name: 'Abayas & Hijabs',
    label: 'ABAYAS · COLLECTION',
    icon: '👗',
    image: '/images/category-abayas.jpg',
    defaultSizes: ['S', 'M', 'L', 'XL'],
    isDefault: false
  },
  {
    id: 'crocs',
    name: 'Crocs Customisées',
    label: 'CROCS · COLLECTION',
    icon: '👡',
    image: '/images/category-crocs.jpg',
    defaultSizes: ['36', '37', '38', '39', '40', '41'],
    isDefault: false
  },
  {
    id: 'sacs',
    name: 'Sacs',
    label: 'SACS · COLLECTION',
    icon: '👜',
    image: '/images/hero-abaya-pink.jpg',
    defaultSizes: ['Standard'],
    isDefault: false
  },
  {
    id: 'sandales',
    name: 'Sandales',
    label: 'SANDALES · COLLECTION',
    icon: '👡',
    image: '/images/hero-abaya-pink.jpg',
    defaultSizes: ['36', '37', '38', '39', '40', '41'],
    isDefault: false
  }
];
