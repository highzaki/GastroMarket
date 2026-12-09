import type { CartItem, Product, Recipe, RecipeFilter, RecipeTag } from '../types';
import avocadoToastImg from '../assets/images/recipe_avocado_toast_1796723066458.jpg';
import pestoTagliatelleImg from '../assets/images/recipe_pesto_tagliatelle_1796723069448.jpg';
import ribeyeBroccoliImg from '../assets/images/recipe_ribeye_broccoli_1796723068163.jpg';
import troutPokeBowlImg from '../assets/images/recipe_trout_poke_bowl_1796723066435.jpg';
import tvorogBerriesImg from '../assets/images/recipe_tvorog_berries_1796723069179.jpg';
import garlicShrimpImg from '../assets/images/recipe_garlic_shrimp_1796723068355.jpg';

export const RECIPE_TAG_LABELS: Record<RecipeTag, string> = {
  breakfast: 'Завтрак',
  dinner: 'Ужин',
  healthy: 'ПП',
  quick: 'До 15 мин',
};

export const RECIPE_FILTERS: { id: RecipeFilter; label: string }[] = [
  { id: 'cart_match', label: 'Под корзину' },
  { id: 'all', label: 'Все' },
  { id: 'breakfast', label: 'Завтрак' },
  { id: 'dinner', label: 'Ужин' },
  { id: 'healthy', label: 'ПП' },
  { id: 'quick', label: 'До 15 мин' },
];

export const RECIPES: Recipe[] = [
  {
    id: 'recipe-avocado-toast',
    title: 'Тост с авокадо, пашотом и черри',
    subtitle: 'Хрустящий ремесленный багет, спелый Хасс и фермерское яйцо с текучим желтком',
    description:
      'Классический утренний тост уровня кофейни: поджаренный ломтик французского багета на закваске, кремовая мякоть авокадо Хасс, тёплое яйцо пашот, сладкие томаты черри и капля греческого оливкового масла.',
    image: avocadoToastImg,
    imageAlt: 'Тост на ремесленном хлебе с ломтиками авокадо Хасс, яйцом пашот и томатами черри',
    prepMinutes: 10,
    servings: 2,
    caloriesPerServing: 430,
    tags: ['breakfast', 'healthy', 'quick'],
    ingredients: [
      { productId: 'prod-7', amountLabel: '4 ломтика' },
      { productId: 'prod-1', amountLabel: '1 шт' },
      { productId: 'prod-22', amountLabel: '2 шт' },
      { productId: 'prod-2', amountLabel: '100 г' },
      { productId: 'prod-13', amountLabel: '1 ст. л.' },
    ],
    steps: [
      'Нарежьте французский багет диагональными ломтями и подрумяньте на сухой сковороде или в тостере 2–3 минуты.',
      'Вскипятите воду в сотейнике, убавьте нагрев до лёгкого кипения, сделайте воронку и аккуратно влейте фермерские яйца на 3 минуты для нежного пашота.',
      'Разомните половину спелого авокадо Хасс вилкой, вторую часть нарежьте тонкими веерами. Разрежьте томаты черри пополам.',
      'Выложите авокадо на тёплый хлеб, сверху поместите яйцо пашот и черри, сбрызните оливковым маслом Extra Virgin и приправьте щепоткой соли.',
    ],
  },
  {
    id: 'recipe-pesto-tagliatelle',
    title: 'Тальятелле с песто, моцареллой и пармезаном',
    subtitle: 'Ароматная яичная паста с соусом из зелёного базилика и двумя итальянскими сырами',
    description:
      'Быстрый ужин в духе северной Италии: гнезда яичной пасты Barilla доходят до состояния аль денте, соединяются с густым соусом песто, нежной мини-моцареллой и выдержанным пармезаном.',
    image: pestoTagliatelleImg,
    imageAlt: 'Тальятелле с зелёным соусом песто, шариками моцареллы, томатами черри и тёртым пармезаном',
    prepMinutes: 15,
    servings: 3,
    caloriesPerServing: 540,
    tags: ['dinner', 'quick'],
    ingredients: [
      { productId: 'prod-14', amountLabel: '250 г' },
      { productId: 'prod-41', amountLabel: '3 ст. л.' },
      { productId: 'prod-25', amountLabel: '100 г' },
      { productId: 'prod-6', amountLabel: '40 г' },
      { productId: 'prod-2', amountLabel: '120 г' },
    ],
    steps: [
      'Отварите тальятелле в подсоленной кипящей воде 6–7 минут до упругости аль денте, сохранив 3–4 ложки крахмалистой воды.',
      'Переложите горячую пасту в миску или снятую с огня сковороду, добавьте соус песто и пару ложек воды от варки для шелковистой эмульсии.',
      'Добавьте половинки сладких томатов черри и шарики мини-моцареллы — они слегка подтают от тепла пасты.',
      'Подавайте сразу, щедро посыпав стружкой выдержанного пармезана.',
    ],
  },
  {
    id: 'recipe-ribeye-broccoli',
    title: 'Стейк Рибай с ароматным маслом и брокколи',
    subtitle: 'Сочная мраморная говядина зернового откорма с соцветиями брокколи и цветной капусты',
    description:
      'Ресторанный ужин дома без лишних сложностей: стейк Рибай доводится на сливочном масле с золотистой корочкой, а в качестве лёгкого гарнира подаются обжаренные соцветия брокколи и цветной капусты.',
    image: ribeyeBroccoliImg,
    imageAlt: 'Жареный стейк Рибай на сливочном масле со свежими соцветиями брокколи на светлой тарелке',
    prepMinutes: 20,
    servings: 2,
    caloriesPerServing: 580,
    tags: ['dinner', 'healthy'],
    ingredients: [
      { productId: 'prod-28', amountLabel: '320 г' },
      { productId: 'prod-24', amountLabel: '30 г' },
      { productId: 'prod-34', amountLabel: '250 г' },
      { productId: 'prod-13', amountLabel: '1 ст. л.' },
    ],
    steps: [
      'Достаньте стейк Рибай из холодильника за 20 минут до жарки и промокните бумажным полотенцем.',
      'Разогрейте сковороду с оливковым маслом, обжарьте стейк по 2,5–3 минуты с каждой стороны, затем добавьте сливочное масло 82,5% и поливайте мясо 1 минуту для карамельной корочки.',
      'Дайте стейку отдохнуть на тёплой тарелке под фольгой 5 минут.',
      'На той же сковороде быстро прогрейте и слегка подрумяньте брокколи с цветной капустой 4–5 минут и подавайте вместе со стейком.',
    ],
  },
  {
    id: 'recipe-trout-poke-bowl',
    title: 'Боул с форелью, руколой, авокадо и рисом басмати',
    subtitle: 'Сбалансированный обед или ужин со слабосолёной форелью и хрустящими овощами',
    description:
      'Свежая композиция для лёгкого и сытного питания: рассыпчатый рис басмати, ломтики карельской слабосолёной форели, спелое авокадо, молодые листья руколы со шпинатом, свежий огурец и заправка из лимонного сока.',
    image: troutPokeBowlImg,
    imageAlt: 'Свежий поке-боул со слабосолёной форелью, авокадо, огурцом, руколой и рисом басмати',
    prepMinutes: 12,
    servings: 2,
    caloriesPerServing: 460,
    tags: ['dinner', 'healthy', 'quick'],
    ingredients: [
      { productId: 'prod-10', amountLabel: '150 г' },
      { productId: 'prod-39', amountLabel: '140 г' },
      { productId: 'prod-19', amountLabel: '60 г' },
      { productId: 'prod-1', amountLabel: '1 шт' },
      { productId: 'prod-17', amountLabel: '120 г' },
      { productId: 'prod-21', amountLabel: '0.5 шт' },
    ],
    steps: [
      'Промойте рис басмати и отварите в подсоленной воде 10 минут до рассыпчатости, затем слегка остудите.',
      'Нарежьте слабосолёную форель аккуратными ломтиками, огурец — тонкими кружочками или соломкой, а авокадо Хасс — дольками.',
      'Выложите в глубокие миски подушку из руколы со шпинатом и тёплый рис басмати.',
      'Разложите сверху форель, авокадо и огурец, сбрызните свежим соком лимона перед самой подачей.',
    ],
  },
  {
    id: 'recipe-tvorog-berries',
    title: 'Фермерский творожный завтрак с ягодами и мёдом',
    subtitle: 'Белковый завтрак без варки с греческим йогуртом, малиной, голубикой и алтайским мёдом',
    description:
      'Нежный рассыпчатый творог 9% соединяется с густым термостатным греческим йогуртом для кремовой текстуры, дополняется ароматными ягодами и ложечкой натурального горного мёда.',
    image: tvorogBerriesImg,
    imageAlt: 'Керамическая миска с фермерским творогом, греческим йогуртом, лесными ягодами и янтарным мёдом',
    prepMinutes: 5,
    servings: 2,
    caloriesPerServing: 340,
    tags: ['breakfast', 'healthy', 'quick'],
    ingredients: [
      { productId: 'prod-23', amountLabel: '200 г' },
      { productId: 'prod-5', amountLabel: '140 г' },
      { productId: 'prod-31', amountLabel: '100 г' },
      { productId: 'prod-43', amountLabel: '2 ч. л.' },
    ],
    steps: [
      'Разморозьте ягодный микс при комнатной температуре за 10 минут или слегка прогрейте 30 секунд для тёплого ягодного соуса.',
      'Соедините в пиале фермерский рассыпчатый творог и греческий йогурт 5%, аккуратно перемешайте ложкой.',
      'Выложите сверху малину, голубику и ежевику вместе с соком и полейте натуральным алтайским мёдом.',
    ],
  },
  {
    id: 'recipe-garlic-shrimp',
    title: 'Чесночные креветки с руколой и тостами бриошь',
    subtitle: 'Королевские креветки в сливочном масле с лимонным соком на румяных тостах',
    description:
      'Яркое горячее блюдо за четверть часа: крупные очищенные креветки быстро карамелизуются на сливочном масле с лимонной цедрой и подаются со свежей зеленью на поджаренных булочках бриошь.',
    image: garlicShrimpImg,
    imageAlt: 'Королевские креветки в сливочно-лимонном соусе с руколой и поджаренными тостами бриошь',
    prepMinutes: 15,
    servings: 2,
    caloriesPerServing: 490,
    tags: ['dinner', 'quick'],
    ingredients: [
      { productId: 'prod-30', amountLabel: '300 г' },
      { productId: 'prod-24', amountLabel: '35 г' },
      { productId: 'prod-19', amountLabel: '60 г' },
      { productId: 'prod-21', amountLabel: '0.5 шт' },
      { productId: 'prod-27', amountLabel: '2 шт' },
    ],
    steps: [
      'Разрежьте булочки бриошь пополам и подрумяньте срез на сухой сковороде до золотистого цвета.',
      'Растопите сливочное масло на среднем огне, выложите обсушенные королевские креветки в один слой и обжаривайте по 1,5 минуты с каждой стороны.',
      'Снимите сковороду с огня, добавьте свежий сок половины лимона и перемешайте креветки в ароматном сливочном соусе.',
      'Подавайте на подушке из руколы и шпината вместе с тёплыми тостами бриошь.',
    ],
  },
];

export interface EnrichedRecipeIngredient {
  productId: string;
  amountLabel: string;
  product: Product | undefined;
  cartQuantity: number;
  isInCart: boolean;
  isAvailable: boolean;
  stockLimit: number | undefined;
}

export interface EnrichedRecipe {
  recipe: Recipe;
  ingredients: EnrichedRecipeIngredient[];
  inCartCount: number;
  totalCount: number;
  missingAvailableIngredients: EnrichedRecipeIngredient[];
  outOfStockIngredients: EnrichedRecipeIngredient[];
  missingPrice: number;
  totalRecipePrice: number;
  matchPercent: number;
}

export interface RecipeFeedSummary {
  items: EnrichedRecipe[];
  cartMatchedCount: number;
  hasCartItems: boolean;
  countsByFilter: Record<RecipeFilter, number>;
}

export function buildEnrichedRecipes(
  recipes: Recipe[],
  catalogProducts: Product[],
  cartItems: CartItem[],
  filter: RecipeFilter
): RecipeFeedSummary {
  const productMap = new Map<string, Product>();
  catalogProducts.forEach((p) => productMap.set(p.id, p));

  const cartQtyMap = new Map<string, number>();
  cartItems.forEach((item) => {
    cartQtyMap.set(item.product.id, item.quantity);
  });

  const enrichedAll: EnrichedRecipe[] = recipes.map((recipe) => {
    const ingredients: EnrichedRecipeIngredient[] = recipe.ingredients.map((spec) => {
      const product = productMap.get(spec.productId);
      const cartQuantity = cartQtyMap.get(spec.productId) || 0;
      const stockLimit =
        product && typeof product.stockQuantity === 'number'
          ? product.stockQuantity
          : undefined;
      const isAvailable = Boolean(
        product &&
          product.inStock &&
          (stockLimit === undefined || stockLimit > 0)
      );

      return {
        productId: spec.productId,
        amountLabel: spec.amountLabel,
        product,
        cartQuantity,
        isInCart: cartQuantity > 0,
        isAvailable,
        stockLimit,
      };
    });

    const totalCount = ingredients.length;
    const inCartCount = ingredients.filter((i) => i.isInCart).length;
    const missingAvailableIngredients = ingredients.filter(
      (i) => !i.isInCart && i.isAvailable
    );
    const outOfStockIngredients = ingredients.filter((i) => !i.isAvailable);
    const missingPrice = missingAvailableIngredients.reduce(
      (sum, item) => sum + (item.product?.price || 0),
      0
    );
    const totalRecipePrice = ingredients.reduce(
      (sum, item) => sum + (item.product?.price || 0),
      0
    );
    const matchPercent =
      totalCount > 0 ? Math.round((inCartCount / totalCount) * 100) : 0;

    return {
      recipe,
      ingredients,
      inCartCount,
      totalCount,
      missingAvailableIngredients,
      outOfStockIngredients,
      missingPrice,
      totalRecipePrice,
      matchPercent,
    };
  });

  const hasCartItems = cartItems.length > 0;
  const cartMatchedCount = enrichedAll.filter((r) => r.inCartCount > 0).length;

  const countsByFilter: Record<RecipeFilter, number> = {
    cart_match: cartMatchedCount > 0 ? cartMatchedCount : enrichedAll.length,
    all: enrichedAll.length,
    breakfast: enrichedAll.filter((r) => r.recipe.tags.includes('breakfast')).length,
    dinner: enrichedAll.filter((r) => r.recipe.tags.includes('dinner')).length,
    healthy: enrichedAll.filter((r) => r.recipe.tags.includes('healthy')).length,
    quick: enrichedAll.filter((r) => r.recipe.tags.includes('quick')).length,
  };

  let filtered: EnrichedRecipe[];
  if (filter === 'cart_match') {
    filtered =
      cartMatchedCount > 0
        ? enrichedAll.filter((r) => r.inCartCount > 0)
        : [...enrichedAll];
  } else if (filter === 'all') {
    filtered = [...enrichedAll];
  } else {
    filtered = enrichedAll.filter((r) => r.recipe.tags.includes(filter));
  }

  // Smart cart-aware ranking: when cart has items or when browsing 'cart_match',
  // surface recipes with highest ingredient overlap and fewest missing items first.
  if (hasCartItems || filter === 'cart_match') {
    filtered.sort((a, b) => {
      if (b.inCartCount !== a.inCartCount) {
        return b.inCartCount - a.inCartCount;
      }
      if (a.missingAvailableIngredients.length !== b.missingAvailableIngredients.length) {
        return a.missingAvailableIngredients.length - b.missingAvailableIngredients.length;
      }
      return a.missingPrice - b.missingPrice;
    });
  }

  return {
    items: filtered,
    cartMatchedCount,
    hasCartItems,
    countsByFilter,
  };
}
