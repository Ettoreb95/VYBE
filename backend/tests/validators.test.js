/**
 * @jest-environment node
 */
import { validatePersonalData, validateSignupInput } from '../utils/validators.js';

describe('validatePersonalData', () => {
  it('should return valid true for correct data', () => {
    const data = {
      name: 'Mario',
      surname: 'Rossi',
      age: 25,
      country: 'IT',
      sex: 'M',
    };
    const result = validatePersonalData(data);
    expect(result.valid).toBe(true);
    expect(Object.keys(result.errors).length).toBe(0);
  });

  it('should return valid false for missing fields', () => {
    const data = {};
    const result = validatePersonalData(data);
    expect(result.valid).toBe(false);
    expect(result.errors).toHaveProperty('name');
    expect(result.errors).toHaveProperty('surname');
    expect(result.errors).toHaveProperty('age');
    expect(result.errors).toHaveProperty('country');
    expect(result.errors).toHaveProperty('sex');
  });

  it('should validate name correctly', () => {
    // Too short
    let result = validatePersonalData({
      name: 'A',
      surname: 'Rossi',
      age: 25,
      country: 'IT',
      sex: 'M',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.name).toBeDefined();

    // Invalid characters
    result = validatePersonalData({
      name: 'Mario123',
      surname: 'Rossi',
      age: 25,
      country: 'IT',
      sex: 'M',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.name).toBeDefined();
  });

  it('should validate name with accented characters and apostrophes correctly', () => {
    const result = validatePersonalData({
      name: 'Niccolò',
      surname: "Dell'Orto",
      age: 25,
      country: 'IT',
      sex: 'M',
    });
    expect(result.valid).toBe(true);
  });

  it('should validate surname correctly', () => {
    // Too short
    let result = validatePersonalData({
      name: 'Mario',
      surname: 'R',
      age: 25,
      country: 'IT',
      sex: 'M',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.surname).toBeDefined();

    // Invalid characters
    result = validatePersonalData({
      name: 'Mario',
      surname: 'Rossi!',
      age: 25,
      country: 'IT',
      sex: 'M',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.surname).toBeDefined();
  });

  it('should validate age correctly', () => {
    // Under 16
    let result = validatePersonalData({
      name: 'Mario',
      surname: 'Rossi',
      age: 15,
      country: 'IT',
      sex: 'M',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.age).toBeDefined();

    // Over 120
    result = validatePersonalData({
      name: 'Mario',
      surname: 'Rossi',
      age: 121,
      country: 'IT',
      sex: 'M',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.age).toBeDefined();

    // Not a number
    result = validatePersonalData({
      name: 'Mario',
      surname: 'Rossi',
      age: 'twenty',
      country: 'IT',
      sex: 'M',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.age).toBeDefined();
  });

  it('should validate country correctly', () => {
    // Invalid code length
    let result = validatePersonalData({
      name: 'Mario',
      surname: 'Rossi',
      age: 25,
      country: 'ITA',
      sex: 'M',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.country).toBeDefined();

    // Invalid characters
    result = validatePersonalData({
      name: 'Mario',
      surname: 'Rossi',
      age: 25,
      country: '12',
      sex: 'M',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.country).toBeDefined();
  });

  it('should validate sex correctly', () => {
    // Invalid value
    const result = validatePersonalData({
      name: 'Mario',
      surname: 'Rossi',
      age: 25,
      country: 'IT',
      sex: 'X',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.sex).toBeDefined();
  });
});

describe('validateSignupInput', () => {
  it('should return valid true for correct signup data', () => {
    const data = {
      username: 'mariorossi',
      email: 'mario@example.com',
      password: 'Password1',
    };
    const result = validateSignupInput(data);
    expect(result.valid).toBe(true);
  });

  it('should return valid false for invalid username', () => {
    const data = {
      username: 'ma', // Too short
      email: 'mario@example.com',
      password: 'Password1',
    };
    const result = validateSignupInput(data);
    expect(result.valid).toBe(false);
    expect(result.field).toBe('username');
  });

  it('should return valid false for invalid email', () => {
    const data = {
      username: 'mariorossi',
      email: 'invalid-email',
      password: 'Password1',
    };
    const result = validateSignupInput(data);
    expect(result.valid).toBe(false);
    expect(result.field).toBe('email');
  });

  it('should return valid false for weak password', () => {
    // Too short
    let result = validateSignupInput({
      username: 'mariorossi',
      email: 'mario@example.com',
      password: 'Pass1',
    });
    expect(result.valid).toBe(false);
    expect(result.field).toBe('password');

    // No uppercase
    result = validateSignupInput({
      username: 'mariorossi',
      email: 'mario@example.com',
      password: 'password1',
    });
    expect(result.valid).toBe(false);
    expect(result.field).toBe('password');

    // No number
    result = validateSignupInput({
      username: 'mariorossi',
      email: 'mario@example.com',
      password: 'Password',
    });
    expect(result.valid).toBe(false);
    expect(result.field).toBe('password');
  });

  it('should return valid true for password with special characters', () => {
    const data = {
      username: 'mariorossi',
      email: 'mario@example.com',
      password: 'Password_123!',
    };
    const result = validateSignupInput(data);
    expect(result.valid).toBe(true);
  });
});
