import { createProfileSchema } from './ProfileForm';

const t = (key) => globalThis.__VYBE_TEST_I18N__?.t?.(key) ?? key;
const profileSchema = createProfileSchema(t);

describe('ProfileForm Validation Schema', () => {
  it('should validate a valid profile', async () => {
    const validData = {
      name: 'Mario',
      surname: 'Rossi',
      age: 25,
      country: 'IT',
      sex: 'M',
      username: 'mariorossi',
      bio: 'Hello world',
      profession: 'Developer',
    };
    await expect(profileSchema.validate(validData)).resolves.toBe(validData);
  });

  it('should fail validation for invalid name', async () => {
    const invalidData = {
      name: 'M', // Too short
      surname: 'Rossi',
      age: 25,
      country: 'IT',
      sex: 'M',
      username: 'mariorossi',
    };
    await expect(profileSchema.validate(invalidData)).rejects.toThrow('Nome troppo corto');
  });

  it('should fail validation for invalid surname', async () => {
    const invalidData = {
      name: 'Mario',
      surname: 'R', // Too short
      age: 25,
      country: 'IT',
      sex: 'M',
      username: 'mariorossi',
    };
    await expect(profileSchema.validate(invalidData)).rejects.toThrow('Cognome troppo corto');
  });

  it('should fail validation for invalid age', async () => {
    // Under 16
    await expect(
      profileSchema.validate({
        name: 'Mario',
        surname: 'Rossi',
        age: 15,
        country: 'IT',
        sex: 'M',
        username: 'mariorossi',
      }),
    ).rejects.toThrow('Devi avere almeno 16 anni');

    // Over 120
    await expect(
      profileSchema.validate({
        name: 'Mario',
        surname: 'Rossi',
        age: 121,
        country: 'IT',
        sex: 'M',
        username: 'mariorossi',
      }),
    ).rejects.toThrow('Età non valida');
  });

  it('should fail validation for invalid country', async () => {
    await expect(
      profileSchema.validate({
        name: 'Mario',
        surname: 'Rossi',
        age: 25,
        country: 'ITA',
        sex: 'M',
        username: 'mariorossi',
      }),
    ).rejects.toThrow('Codice nazione non valido');
  });

  it('should fail validation for invalid sex', async () => {
    await expect(
      profileSchema.validate({
        name: 'Mario',
        surname: 'Rossi',
        age: 25,
        country: 'IT',
        sex: 'X',
        username: 'mariorossi',
      }),
    ).rejects.toThrow('Sesso non valido');
  });
});
