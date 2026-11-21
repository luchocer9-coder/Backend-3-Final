import { InvalidPaginationError, InvalidFilterError } from '../errors/custom-errors.js';

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 10;
export const MAX_LIMIT = 50;

const toPositiveInteger = (value, defaultValue) => {
  if (value === undefined) return defaultValue;
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
};

// Lee page y limit de la query. Por defecto, página 1 con 10 resultados; nunca más de 50
export const parsePagination = (query = {}) => {
  const page = toPositiveInteger(query.page, DEFAULT_PAGE);
  const limit = toPositiveInteger(query.limit, DEFAULT_LIMIT);

  if (page === null || limit === null || limit > MAX_LIMIT) {
    throw new InvalidPaginationError({
      page: query.page ?? null,
      limit: query.limit ?? null,
      rules: `page y limit tienen que ser enteros positivos; limit hasta ${MAX_LIMIT}`,
    });
  }

  return { page, limit };
};

// Valida un filtro que solo acepta ciertos valores, como un estado o un rol
export const parseEnumFilter = (name, value, allowed) => {
  if (value === undefined) return undefined;

  if (!allowed.includes(value)) {
    throw new InvalidFilterError(name, value, allowed);
  }

  return value;
};

// Valida un filtro que tiene que ser un id
export const parseIdFilter = (name, value, isValidId) => {
  if (value === undefined) return undefined;

  if (!isValidId(value)) {
    throw new InvalidFilterError(name, value, ['id de MongoDB']);
  }

  return value;
};

// Arma el objeto de filtros sin los que no se enviaron
export const compactFilters = (filters) =>
  Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined));

// Datos de paginación que acompañan a cada listado
export const buildPage = ({ items, total }, { page, limit }) => ({
  items,
  pagination: {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    hasNextPage: page * limit < total,
    hasPrevPage: page > 1,
  },
});
