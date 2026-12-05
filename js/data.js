/* ZARA Redesign — catalogue data (shared by every page)
   IA from Phase 1 card sort: 6 departments · 7 product categories · occasion tags
   feed the AI stylist and the natural-language search. */

window.ZDATA = (function () {
  const A = (n) => `assets/zara_img_${n}.png`;

  const DEPARTMENTS = [
    { id: 'Women',       label: 'Women',       img: A(14), alt: 'Woman in a white sleeveless ribbed top' },
    { id: 'Men',         label: 'Men',         img: A(15), alt: 'Man seated in a light grey suit' },
    { id: 'Kids',        label: 'Kids',        img: A(16), alt: 'Child in a camel pea coat and knitted scarf' },
    { id: 'Accessories', label: 'Accessories', img: A(17), alt: 'Olive canvas tote bag with leather handles' },
    { id: 'Beauty',      label: 'Beauty',      img: A(18), alt: 'Red lipstick with makeup brushes' },
    { id: 'Sale',        label: 'Sale',        img: null,  alt: '' }
  ];

  const SIZES = ['XS', 'S', 'M', 'L', 'XL'];

  const PRODUCTS = [
    {
      id: 0, dept: 'Women', category: 'Outerwear', name: 'Oversized Wool Blazer', price: 49.9,
      tags: ['NEW'], img: A(1), alt: 'Model in a brown oversized wool blazer with dark shawl lapels, white T-shirt and light-wash jeans',
      gallery: [
        { src: A(1),  alt: 'Front view: brown oversized wool blazer belted at the waist, styled with jeans' },
        { src: A(12), alt: 'Walking view: blazer worn open over a white T-shirt with wide-leg jeans' },
        { src: A(10), alt: 'Close-up of the brushed wool texture and single front button' },
        { src: A(9),  alt: 'Full-length view against a grey wall showing the asymmetric hem' }
      ],
      colors: [{ name: 'Tobacco', hex: '#7a5b3e', group: 'Brown' }, { name: 'Black', hex: '#111111', group: 'Black' }, { name: 'Charcoal', hex: '#4a4a4a', group: 'Grey' }],
      sizes: SIZES, soldOut: ['XL'], occasions: ['office', 'weekend', 'cool'],
      desc: 'Relaxed-fit blazer in a brushed wool blend with contrast shawl lapels, front flap pockets and a tonal lining.',
      materials: '52% wool, 45% recycled polyester, 3% elastane. Dry clean only.',
      fitNote: 'Oversized cut. If you prefer a closer fit, choose one size down.'
    },
    {
      id: 1, dept: 'Women', category: 'Tops', name: 'Satin Button Shirt', price: 29.9,
      tags: ['NEW'], img: A(2), alt: 'Model in an ivory satin shirt with gold buttons, standing against a stone wall',
      colors: [{ name: 'Ivory', hex: '#efe7d6', group: 'White' }, { name: 'Black', hex: '#111111', group: 'Black' }],
      sizes: SIZES, soldOut: [], occasions: ['office', 'dinner'],
      desc: 'Fluid satin-finish shirt with a classic collar, metal buttons and long cuffed sleeves.',
      materials: '70% viscose, 30% silk. Hand wash cold.', fitNote: 'Relaxed fit. True to size.'
    },
    {
      id: 2, dept: 'Women', category: 'Bottoms', name: 'Tailored Wool Trousers', price: 89.9,
      tags: [], img: A(3), alt: 'Model in a camel double-breasted suit jacket and matching wide tailored trousers',
      colors: [{ name: 'Camel', hex: '#b39a7a', group: 'Brown' }, { name: 'Black', hex: '#111111', group: 'Black' }],
      sizes: SIZES, soldOut: ['XS'], occasions: ['office', 'dinner'],
      desc: 'High-rise pleated trousers with a full-length wide leg and pressed creases.',
      materials: '64% wool, 34% polyester, 2% elastane. Dry clean.', fitNote: 'Regular fit at the waist, wide through the leg.'
    },
    {
      id: 3, dept: 'Women', category: 'Knitwear', name: 'Cashmere Crew Sweater', price: 129,
      tags: [], img: A(4), alt: 'Moss-grey crew-neck cashmere sweater layered over a beige collared shirt',
      colors: [{ name: 'Moss grey', hex: '#5f5e55', group: 'Grey' }, { name: 'Oat', hex: '#d8ceb9', group: 'White' }],
      sizes: SIZES, soldOut: [], occasions: ['office', 'cool', 'weekend'],
      desc: '100% cashmere crew-neck sweater with ribbed collar, cuffs and hem.',
      materials: '100% cashmere. Hand wash cold, dry flat.', fitNote: 'Regular fit. True to size.'
    },
    {
      id: 4, dept: 'Women', category: 'Dresses', name: 'Belted Midi Wrap Dress', price: 59.9,
      tags: [], img: A(5), alt: 'Model in a charcoal belted midi wrap dress with black knee-high boots',
      colors: [{ name: 'Charcoal', hex: '#3a3b3d', group: 'Grey' }, { name: 'Black', hex: '#111111', group: 'Black' }],
      sizes: SIZES, soldOut: ['L'], occasions: ['dinner', 'office'],
      desc: 'Wrap-front midi dress with dropped shoulders, a thin leather-effect belt and an asymmetric hem.',
      materials: '100% polyester. Machine wash 30°C.', fitNote: 'Relaxed through the body. True to size.'
    },
    {
      id: 5, dept: 'Women', category: 'Outerwear', name: 'Double-Breasted Wool Coat', price: 199,
      tags: [], img: A(6), alt: 'Model in a grey double-breasted wool coat over a purple hoodie and wide jeans on a city street',
      colors: [{ name: 'Grey marl', hex: '#7b7670', group: 'Grey' }, { name: 'Black', hex: '#111111', group: 'Black' }],
      sizes: SIZES, soldOut: [], occasions: ['cool', 'weekend', 'office'],
      desc: 'Double-faced wool coat with notched lapels, deep patch pockets and a straight hip-length cut.',
      materials: '80% wool, 20% polyamide. Dry clean.', fitNote: 'Roomy enough to layer a knit underneath.'
    },
    {
      id: 6, dept: 'Women', category: 'Tops', name: 'Lace-Trim Satin Camisole', price: 39.9,
      tags: ['LIMITED'], img: A(7), alt: 'Model in a rosewood satin camisole with lace trim and matching wide satin trousers',
      colors: [{ name: 'Rosewood', hex: '#9a5a52', group: 'Pink' }, { name: 'Ivory', hex: '#f4efe6', group: 'White' }],
      sizes: SIZES, soldOut: ['XS', 'S'], occasions: ['dinner', 'warm'],
      desc: 'Satin camisole with adjustable straps and scalloped lace trim at the neckline and hem.',
      materials: '100% polyester satin. Hand wash.', fitNote: 'Fitted at the bust, fluid below.'
    },
    {
      id: 7, dept: 'Women', category: 'Bottoms', name: 'Pleated Wide-Leg Trousers', price: 79.9,
      tags: [], img: A(8), alt: 'Model in a pale pink V-neck sweater and black pleated wide-leg trousers',
      colors: [{ name: 'Black', hex: '#111111', group: 'Black' }, { name: 'Sand', hex: '#cbbba0', group: 'Brown' }],
      sizes: SIZES, soldOut: [], occasions: ['weekend', 'warm', 'office'],
      desc: 'Linen-blend trousers with front pleats, side pockets and a floor-grazing wide leg.',
      materials: '55% linen, 45% viscose. Machine wash 30°C.', fitNote: 'High rise. True to size.'
    },
    {
      id: 8, dept: 'Men', category: 'Outerwear', name: 'Light Grey Suit Blazer', price: 149,
      tags: ['NEW'], img: A(15), alt: 'Male model seated in a light grey single-breasted suit with a black shirt',
      colors: [{ name: 'Ice grey', hex: '#cfd0d4', group: 'Grey' }, { name: 'Black', hex: '#111111', group: 'Black' }],
      sizes: ['S', 'M', 'L', 'XL'], soldOut: [], occasions: ['office', 'dinner'],
      desc: 'Slim-fit suit blazer in a lightweight wool blend with notch lapels and two-button front.',
      materials: '70% wool, 30% polyester. Dry clean.', fitNote: 'Slim fit. Size up for layering.'
    },
    {
      id: 9, dept: 'Men', category: 'Outerwear', name: 'Check Wool Blazer', price: 119,
      tags: [], img: A(11), alt: 'Flat-lay photo of a grey check single-breasted wool blazer',
      colors: [{ name: 'Grey check', hex: '#6e6e6e', group: 'Grey' }],
      sizes: ['S', 'M', 'L', 'XL'], soldOut: ['S'], occasions: ['office', 'cool'],
      desc: 'Prince-of-Wales check blazer with peak lapels and a one-button closure.',
      materials: '60% wool, 40% polyester. Dry clean.', fitNote: 'Relaxed fit.'
    },
    {
      id: 10, dept: 'Kids', category: 'Outerwear', name: 'Kids Camel Pea Coat', price: 69.9, was: 89.9,
      tags: ['SALE'], img: A(16), alt: 'Child in a camel double-breasted pea coat, patterned scarf and dark jeans',
      colors: [{ name: 'Camel', hex: '#b69574', group: 'Brown' }, { name: 'Navy', hex: '#24344d', group: 'Blue' }],
      sizes: ['XS', 'S', 'M', 'L'], soldOut: [], occasions: ['cool', 'weekend'],
      desc: 'Brushed wool-blend pea coat with horn-effect buttons and a soft quilted lining.',
      materials: '50% wool, 50% polyester. Machine wash 30°C.', fitNote: 'Sizes map to ages 6–13.'
    },
    {
      id: 11, dept: 'Accessories', category: 'Bags', name: 'Utility Canvas Tote', price: 59.9,
      tags: [], img: A(17), alt: 'Olive canvas tote bag with black leather handles and three front pockets',
      colors: [{ name: 'Olive', hex: '#4c4b3d', group: 'Green' }, { name: 'Black', hex: '#111111', group: 'Black' }],
      sizes: ['One size'], soldOut: [], occasions: ['office', 'weekend'],
      desc: 'Structured canvas tote with leather-effect handles and exterior slip pockets. Fits a 15" laptop.',
      materials: '100% cotton canvas. Spot clean.', fitNote: 'W 42 × H 30 × D 14 cm.'
    },
    {
      id: 12, dept: 'Beauty', category: 'Beauty', name: 'Velvet Matte Lipstick 01 Crimson', price: 19.9,
      tags: ['LIMITED'], img: A(18), alt: 'Red lipstick bullet with an embossed logo beside two makeup brushes',
      colors: [{ name: 'Crimson', hex: '#b91c1c', group: 'Red' }, { name: 'Rose', hex: '#9d4d52', group: 'Pink' }],
      sizes: ['One size'], soldOut: [], occasions: ['dinner'],
      desc: 'Highly pigmented matte lipstick with hydrating botanical oils in a refillable case.',
      materials: '3.5 g. Vegan formula.', fitNote: ''
    },
    {
      id: 13, dept: 'Women', category: 'Knitwear', name: 'Ribbed Mock-Neck Knit', price: 24.9, was: 35.9,
      tags: ['SALE'], img: A(14), alt: 'Model in a white sleeveless ribbed mock-neck top and white trousers',
      colors: [{ name: 'White', hex: '#f7f7f5', group: 'White' }, { name: 'Black', hex: '#111111', group: 'Black' }],
      sizes: SIZES, soldOut: ['M'], occasions: ['warm', 'office', 'weekend'],
      desc: 'Fine-rib sleeveless knit with a mock neck. End-of-season price.',
      materials: '80% viscose, 20% polyamide. Machine wash 30°C.', fitNote: 'Fitted. Size up for a relaxed look.'
    }
  ];

  const COLOR_GROUPS = ['Black', 'White', 'Grey', 'Brown', 'Pink', 'Green', 'Blue', 'Red'];
  const CATEGORIES = ['Outerwear', 'Tops', 'Knitwear', 'Bottoms', 'Dresses', 'Bags', 'Beauty'];

  const EDITORIAL = {
    hero: { src: A(20), alt: '' },              /* decorative backdrop; heading carries the meaning */
    fw26: { src: A(19), alt: 'Model in a sage slip dress standing on dark volcanic ground under a pink evening sky' },
    arrivals: { src: A(21), alt: 'Close crop of a black satin top with fluted sleeves in motion' }
  };

  return { DEPARTMENTS, PRODUCTS, SIZES, COLOR_GROUPS, CATEGORIES, EDITORIAL };
})();
