import { strict as assert } from 'node:assert';
import { categoryIcon } from './categoryIcon';

assert.equal(categoryIcon('Resturant'), 'Utensils');
assert.equal(categoryIcon('My Fitness Gym'), 'Dumbbell');
assert.equal(categoryIcon('car wash'), 'Sparkles');
assert.equal(categoryIcon('unknown'), 'Layers');
assert.equal(categoryIcon('digital marketing'), 'Cpu');
assert.equal(categoryIcon('Arch'), 'Building2');
assert.equal(categoryIcon('Interior design'), 'Armchair');
assert.equal(categoryIcon('Salon'), 'Flower2');
assert.equal(categoryIcon('Laser clinic'), 'ScanLine');
assert.equal(categoryIcon('Car'), 'Car');
assert.equal(categoryIcon('Shah Artist'), 'Palette');
assert.equal(categoryIcon('Game and Toys'), 'Gamepad2');
assert.equal(categoryIcon('Viola Agency'), 'Megaphone');
assert.equal(categoryIcon('Products'), 'Package');
assert.equal(categoryIcon('Service'), 'Wrench');
