// Who may use the admin, and how they stay signed in
import {
  createHmac,
  randomBytes,
  scrypt as derive,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { Conflict, store } from "./store.js";

const scrypt = promisify(derive);
const file = "people.json";
export const lifetime = 8 * 3600000;
export const shortest = 12;

// The first person comes from the host's settings. Changing the password there
// resets it here too, which is the way back in if it is ever forgotten.
export const setup = {
  email: tidy(process.env.ADMIN_EMAIL),
  password: process.env.ADMIN_PASSWORD ?? "",
};
export function tidy(email) {
  return String(email ?? "")
    .trim()
    .toLowerCase();
}
export const validEmail = (email) =>
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && email.length <= 200;
export const validPassword = (password) =>
  typeof password === "string" &&
  password.trim().length >= shortest &&
  password.length <= 256;

async function seal(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scrypt(password, salt, 64)).toString("hex");
  return { salt, hash };
}
async function opens(password, sealed) {
  if (typeof password !== "string" || password.length > 256) return false;
  const hash = await scrypt(password, sealed.salt, 64);
  return timingSafeEqual(hash, Buffer.from(sealed.hash, "hex"));
}

async function load() {
  const found = await store.read(file);
  return found
    ? { ...JSON.parse(found.data), etag: found.etag }
    : { key: randomBytes(32).toString("hex"), people: [] };
}
// Makes a change, starting again if someone else changed the list meanwhile.
// `change` returns false when there is nothing to save.
async function revise(change, tries = 3) {
  const { etag, ...record } = await load();
  if ((await change(record)) === false) return record;
  try {
    await store.write(file, JSON.stringify(record), etag);
    return record;
  } catch (error) {
    if (!(error instanceof Conflict) || tries === 1) throw error;
    return revise(change, tries - 1);
  }
}

const nobody = seal(randomBytes(16).toString("hex"));
// Returns the cookie for a correct email and password
export async function signIn(email, password) {
  email = tidy(email);
  const record = await revise(async ({ people }) => {
    if (email !== setup.email) return false;
    const known = people.findIndex((p) => p.email === email);
    if (
      people[known]?.setup &&
      (await opens(setup.password, people[known].setup))
    )
      return false;
    if (known >= 0) people.splice(known, 1);
    people.unshift({
      email,
      ...(await seal(setup.password)),
      setup: await seal(setup.password),
    });
  });
  const person = record.people.find((p) => p.email === email);
  // Takes as long for an unknown email, so it does not give away who has access
  const correct = await opens(password, person ?? (await nobody));
  return person && correct ? cookie(person, record.key) : undefined;
}

// A signed note of who this is and until when. It covers the stored password,
// so changing that or removing the person signs them out everywhere.
const sign = (text, person, key) =>
  createHmac("sha256", key)
    .update(text + person.hash)
    .digest("base64url");
function cookie(person, key) {
  const text = Buffer.from(
    JSON.stringify([person.email, Date.now() + lifetime]),
  ).toString("base64url");
  return text + "." + sign(text, person, key);
}
export async function whoIs(cookie) {
  const [text, signature] = String(cookie ?? "").split(".");
  if (!signature) return;
  let email, until;
  try {
    [email, until] = JSON.parse(Buffer.from(text, "base64url"));
  } catch {
    return;
  }
  if (!(until > Date.now())) return;
  const { people, key } = await load();
  const person = people.find((p) => p.email === email);
  const expected = person && Buffer.from(sign(text, person, key));
  const given = Buffer.from(signature);
  if (expected?.length === given.length && timingSafeEqual(expected, given))
    return email;
}

export async function everyone() {
  const { people } = await load();
  return people.map(({ email }) => ({
    email,
    fixed: email === setup.email,
  }));
}
// Returns false when the email already has access
export async function add(email, password) {
  const sealed = await seal(password);
  let added = true;
  await revise(({ people }) => {
    added = !people.some((p) => p.email === email);
    if (!added) return false;
    people.push({ email, ...sealed });
  });
  return added;
}
export const remove = (email) =>
  revise((record) => {
    record.people = record.people.filter((p) => p.email !== email);
  });
// Returns a new cookie, because the old one stops working
export async function changePassword(email, current, password) {
  const sealed = await seal(password);
  let person;
  const { key } = await revise(async ({ people }) => {
    person = people.find((p) => p.email === email);
    if (!person || !(await opens(current, person))) {
      person = undefined;
      return false;
    }
    Object.assign(person, sealed);
  });
  return person && cookie(person, key);
}
