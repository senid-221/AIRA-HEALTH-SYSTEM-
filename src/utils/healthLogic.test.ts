import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBmi,
  computeWellnessScore,
  normalizeIdCard,
  normalizePhone,
  parseWeeklySteps,
  validateCredentials,
} from './healthLogic';

test('normalizes Rwandan ID card and phone numbers consistently', () => {
  assert.equal(normalizeIdCard(' 1 1998 8 0012345 1 02 '), '1199880012345102');
  assert.equal(normalizePhone(' +250 (788) 123-456 '), '+250788123456');
  assert.equal(normalizePhone('0788 123 456'), '+250788123456');
  assert.equal(normalizePhone('250791234567'), '+250791234567');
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
    eveningMedTaken: false,
    focusProgress: 65,
  });
  assert.ok(baseline >= 80 && baseline <= 92);

  const improved = computeWellnessScore({
    heartRateBpm: 70,
    dailySteps: 10000,
    sleepHours: 8,
    hydrationMl: 2000,
    eveningMedTaken: true,
    focusProgress: 100,
  });
  assert.ok(improved > baseline);
  assert.equal(improved, 100);
});

test('computes BMI and parses 7-day weekly steps safely', () => {
  const res = computeBmi(64, 170);
  assert.equal(res.bmi, 22.1);
  assert.equal(res.category, 'Healthy Weight');

  assert.deepEqual(parseWeeklySteps('invalid'), [5400, 6800, 7200, 8100, 9200, 7900, 8400]);
  assert.deepEqual(parseWeeklySteps('[1000,2000,3000,4000,5000,6000,7000]'), [
    1000, 2000, 3000, 4000, 5000, 6000, 7000,
  ]);
});
