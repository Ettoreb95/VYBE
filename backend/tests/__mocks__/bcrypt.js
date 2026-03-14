const normalize = (v) => String(v ?? '');

const hash = async (value, saltRounds = 10) => {
  return `$2b$${String(saltRounds)}$${normalize(value)}`;
};

const isMatch = (plain, hashed) => {
  const h = normalize(hashed);
  if (h.startsWith('$2')) {
    const parts = h.split('$');
    return parts[3] === normalize(plain);
  }
  if (h.startsWith('hashed:')) {
    return h === `hashed:${normalize(plain)}`;
  }
  return false;
};

const compare = async (plain, hashed) => isMatch(plain, hashed);

const compareSync = (plain, hashed) => isMatch(plain, hashed);

export default { hash, compare, compareSync };
