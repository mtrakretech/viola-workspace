// ponytail: Keyword matching covers common industries; add synonyms as new categories appear.
const industries: [RegExp, string][] = [
  [/\b(laundry|laundries|dry cleaning|dry cleaners?)\b/i, 'WashingMachine'],
  [/\b(3d|logo|logos)\b/i, 'Boxes'],
  [/\b(christmas|xmas|festive|holiday|holidays)\b/i, 'Gift'],
  [/\b(restaurants?|resturants?|restaraunts?|food|dining|catering|kitchen)\b/i, 'Utensils'],
  [/\b(gyms?|fitness|workouts?|training|sport|sports)\b/i, 'Dumbbell'],
  [/\b(coffee|cafes?|café|bakery|bakeries)\b/i, 'Coffee'],
  [/\b(juice|drinks?|beverages?|bar|bars)\b/i, 'GlassWater'],
  [/\b(lasers?|laser hair removal)\b/i, 'ScanLine'],
  [/\b(beauty|salon|spa|cosmetics?|makeup|skincare|flowers?|florist)\b/i, 'Flower2'],
  [/\b(cleaning|cleaners?|laundry|car wash)\b/i, 'Sparkles'],
  [/\b(interior|interiors|furniture|decor|decoration)\b/i, 'Armchair'],
  [/\b(real estate|property|properties|construction|arch|architect|architects|architecture|architectural|building)\b/i, 'Building2'],
  [/\b(cars?|automotive|auto|vehicles?|garage)\b/i, 'Car'],
  [/\b(jewelry|jewellery|jewels?|luxury|diamonds?)\b/i, 'Gem'],
  [/\b(technology|tech|software|digital|computer|computers|it)\b/i, 'Cpu'],
  [/\b(health|healthcare|medical|clinic|hospital|dental|dentist|pharmacy)\b/i, 'HeartPulse'],
  [/\b(fashion|clothing|clothes|apparel|boutique)\b/i, 'Shirt'],
  [/\b(education|school|university|learning|courses?)\b/i, 'GraduationCap'],
  [/\b(travel|tourism|tours?|airline|flights?)\b/i, 'Plane'],
  [/\b(hotels?|hospitality|resorts?|accommodation)\b/i, 'BedDouble'],
  [/\b(finance|bank|banking|accounting|investment)\b/i, 'Landmark'],
  [/\b(photography|photographer|camera|video|film)\b/i, 'Camera'],
  [/\b(pets?|animals?|veterinary|vet)\b/i, 'PawPrint'],
  [/\b(games?|gaming|toys?|play)\b/i, 'Gamepad2'],
  [/\b(art|artist|artists|artwork|illustration|illustrator)\b/i, 'Palette'],
  [/\b(agency|agencies|advertising|marketing|branding)\b/i, 'Megaphone'],
  [/\b(products?|goods|packaging)\b/i, 'Package'],
  [/\b(services?|maintenance|repair)\b/i, 'Wrench'],
  [/\b(shop|shops|shopping|store|retail|market)\b/i, 'ShoppingBag'],
];

export function categoryIcon(name: string): string {
  return industries.find(([pattern]) => pattern.test(name))?.[1] ?? 'Layers';
}
