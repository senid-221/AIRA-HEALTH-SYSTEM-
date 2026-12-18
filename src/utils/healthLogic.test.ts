import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBmi,
  computeWellnessScore,
  isValidRwandanPhone,
  normalizeIdCard,
  normalizePhone,
  recommendSpecialty,
  validateCredentials,
} from './healthLogic';

test('normalizes Rwandan ID card and phone numbers consistently', () => {
  assert.equal(normalizeIdCard(' 1 1998 8 0012345 1 02 '), '1199880012345102');
  assert.equal(normalizePhone(' +250 (788) 123-456 '), '+250788123456');
  assert.equal(normalizePhone('0788 123 456'), '+250788123456');
  assert.equal(normalizePhone('250791234567'), '+250791234567');
  assert.equal(isValidRwandanPhone('0788 123 456'), true);
  assert.equal(isValidRwandanPhone('+15550192834'), false);
});

test('validates Rwandan National ID, Rwandan phone number, and 6-digit passcode', () => {
  const ok = validateCredentials({
    idCardNumber: '1 1998 8 0012345 1 02',
    phoneNumber: '0788123456',
    passcode: '482910',
    fullName: 'Aline Uwimana',
    isRegister: true,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.normalizedIdCard, '1199880012345102');
  assert.equal(ok.normalizedPhone, '+250788123456');

  const badPasscode = validateCredentials({
    idCardNumber: '1199880012345102',
    phoneNumber: '+250788123456',
    passcode: '123',
  });
  assert.equal(badPasscode.valid, false);
  assert.match(badPasscode.error ?? '', /6 digits/);

  const badId = validateCredentials({
    idCardNumber: 'ID994821',
    phoneNumber: '+250788123456',
    passcode: '123456',
  });
  assert.equal(badId.valid, false);
  assert.match(badId.error ?? '', /16 digits/);

  const badPhone = validateCredentials({
    idCardNumber: '1199880012345102',
    phoneNumber: '+15550192834',
    passcode: '123456',
  });
  assert.equal(badPhone.valid, false);
  assert.match(badPhone.error ?? '', /Rwandan phone/);
});

test('computes wellness score within 10..100 bounds and increases when habits improve', () => {
  const baseline = computeWellnessScore({
    heartRateBpm: 72,
    dailySteps: 8400,
    sleepHours: 7.5,
    hydrationMl: 1650,
  });
  assert.ok(baseline >= 85 && baseline <= 95, `unexpected baseline ${baseline}`);

  const improved = computeWellnessScore({
    heartRateBpm: 70,
    dailySteps: 10000,
    sleepHours: 8,
    hydrationMl: 2000,
  });
  assert.ok(improved > baseline);
  assert.equal(improved, 100);
});

test('computes BMI buckets correctly', () => {
  const res = computeBmi(64, 170);
  assert.equal(res.bmi, 22.1);
  assert.equal(res.category, 'Healthy Weight');
  assert.equal(computeBmi(45, 170).category, 'Underweight');
  assert.equal(computeBmi(100, 170).category, 'Obesity');
});

test('recommends a specialty from free-text symptoms', () => {
  assert.equal(recommendSpecialty('crushing chest pain and palpitations'), 'Cardiology');
  assert.equal(recommendSpecialty('my baby has a fever'), 'Paediatrics');
  assert.equal(recommendSpecialty('I fell and my knee is swollen'), 'Orthopaedics');
  assert.equal(recommendSpecialty('general tiredness and mild headache'), 'General Medicine');
});
