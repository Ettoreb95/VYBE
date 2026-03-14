const hash = async (value, _saltRounds = 10) => {
  return `hashed:${String(value)}`;
};

const compare = async (plain, hashed) => {
  return String(hashed) === `hashed:${String(plain)}`;
};

const compareSync = (plain, hashed) => {
  return String(hashed) === `hashed:${String(plain)}`;
};

export default { hash, compare, compareSync };
