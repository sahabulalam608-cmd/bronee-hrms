/* Pre-computed PBKDF2 credentials for the seeded demo dataset.
 * Every seeded account uses the password: Bronne@2026
 * Hashed offline so the app boots instantly; the production Worker hashes
 * user-supplied passwords with the same algorithm (shared/crypto.ts).
 */
export const SEED_CREDENTIALS: { employeeId: string; email: string; passwordHash: string }[] = [
  { employeeId: 'emp-hr-admin', email: 'bronneltd@gmail.com', passwordHash: 'pbkdf2$100000$F40EGnv16svkf7JpUQp+9g==$e8Y8mzR/zpiVji37qHp/VghvMtMzK3Xwjs+0NKFLc5o=' },
  { employeeId: 'emp-farhana', email: 'farhana.bronne@gmail.com', passwordHash: 'pbkdf2$100000$dkVD2Ujbm25egRPAJO1d3w==$BvifASmlKB1tWoq8JMc9uxhkoqU6+7I1CT3Bvue+wi4=' },
  { employeeId: 'emp-nusrat', email: 'nusrat.bronne@gmail.com', passwordHash: 'pbkdf2$100000$mR3avf9L107fx7R80mpTQg==$7y+o3uCuvUgw+SmbFBd1tOvYQE4wVuyiRCG9dWkyzrY=' },
  { employeeId: 'emp-ismail', email: 'ismailhossainm712@gmail.com', passwordHash: 'pbkdf2$100000$3vAEmKXz930CsLuPwlKzjQ==$RD9/C/fUZYCyUTvxwUU2qKQdeUV5G2RmrfBtT7IzT1E=' },
  { employeeId: 'emp-mayin', email: 'myindemo@gmail.com', passwordHash: 'pbkdf2$100000$JyZ4bgSZcMjwSDTLO8H5aA==$ERritwKT4iHMMYYuIEyJlFBASx8CneyPqWnXaOWx1xg=' },
  { employeeId: 'emp-sabbir', email: 'sabbir.ahmed@bronneltd.com', passwordHash: 'pbkdf2$100000$rWZyhbPKS8Ec3BaNESkYaQ==$rYg2pkATQ7ilKgbgWJad7JFvMdfkZ6q3V7YsbPmhXx4=' },
  { employeeId: 'emp-sanjida', email: 'sanjidaaktersampa005@gmail.com', passwordHash: 'pbkdf2$100000$BNI6+mGAioGdNN+SMTQf6Q==$0fQqtW5iEtP/fVf8A+zqlfdusHP0nZ9rfBX5NCXW/Lg=' },
  { employeeId: 'emp-ashif', email: 'alashif.official@gmail.com', passwordHash: 'pbkdf2$100000$755I3eQTm00Jy49sJIT+Gg==$e3SDzO+nP29V+Kf2maxKgkSyN2SL6aaUvUNMtRoVW/o=' },
  { employeeId: 'emp-rabbi', email: 'rabbihossain255@gmail.com', passwordHash: 'pbkdf2$100000$5egLwbDDI1Byca5HvHHobg==$uTwzq+x39YVx8fWco5XNAGMhQO4S8FXLpE5KDikeDYQ=' },
  { employeeId: 'emp-mohiuddin', email: 'mohiuddin.bronne@gmail.com', passwordHash: 'pbkdf2$100000$NM35/Z8vr3SnGuLmv5xMvQ==$97FyZLreeyKqOLOJ94lWQf4p49X45nDmw9tjMkc4C6Y=' },
  { employeeId: 'emp-abir', email: 'abir.bronne@gmail.com', passwordHash: 'pbkdf2$100000$xz3b7C8VUZ44rCirFS5iEg==$V3zj7cpNvscykQ3J3e134enPZL33mBvhVb+jkJ3pkQM=' },
  { employeeId: 'emp-shohid', email: 'shohid.bronne@gmail.com', passwordHash: 'pbkdf2$100000$Yz7LKQ4TED7O9JnVZFkS4w==$nfzVVgOfnt2wLhJek44EsOBiFzJvU6TM7EBsB9MRMQo=' },
  { employeeId: 'emp-abduljalil', email: 'abduljalil.bronne@gmail.com', passwordHash: 'pbkdf2$100000$hQQhYnW9mdfLX9e3Bw2hDQ==$EVKwCx0sJmBI+Q2R8w7kitdbK8XHfKF09sOWDZ3MUNA=' },
  { employeeId: 'emp-sabbir-ahamed', email: 'sezan5800@gmail.com', passwordHash: 'pbkdf2$100000$bsTCjnW4V6ER9MPuN7S2ig==$FFiSM/EstOW7oHlC6C0SU7NPTTIRPVaR8q12nZXqIv8=' },
  { employeeId: 'emp-tania', email: 'tania.bronne@gmail.com', passwordHash: 'pbkdf2$100000$Gj9gx9r1ksIxkebECl1Baw==$fGbcdIppLXUk30FSU+0FCmm0obW0nKZ8reR1hm7fZNY=' },
  { employeeId: 'emp-rafiq', email: 'rafiq.bronne@gmail.com', passwordHash: 'pbkdf2$100000$dhRDYMqc8Vu3QuO4EznT2Q==$G/JydlNN/U57Cy7QWsrry9Z7G/mPZdgJDhfj7gSMB3g=' },
];
