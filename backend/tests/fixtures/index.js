import fs from 'fs';
import path from 'path';

const FIXTURE_DIR = path.join(process.cwd(), 'backend', 'tests', 'fixtures');
const TEST_IMAGE_B64 =
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEAAkGBxISEhUREhIVFRUVFRUVFRUVFRUVFRUWFxUVFRUYHSggGBolGxUVITEhJSkrLi4uFx8zODMtNygtLisBCgoKDg0OGxAQGy0lHyYtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLf/AABEIAKAAoAMBIgACEQEDEQH/xAAbAAEAAgMBAQAAAAAAAAAAAAAABQYBAwQCB//EADQQAAIBAgMFBgQEBwAAAAAAAAABAgMRBBIhMQVBUWFxgZEiMrHB0fAUQlLR8TNicuLxQ1Nygv/EABkBAQADAQEAAAAAAAAAAAAAAAABAgMEBf/EACMRAQACAwEAAgMBAQAAAAAAAAABAhESITFBURNhIkH/2gAMAwEAAhEDEQA/AK9QAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/Z';

export const TEST_IMAGE_PATH = path.join(FIXTURE_DIR, 'test-image.jpg');
export const MALICIOUS_IMAGE_PATH = path.join(FIXTURE_DIR, 'malicious.jpg');

export function ensureFixtures() {
  if (!fs.existsSync(FIXTURE_DIR)) {
    fs.mkdirSync(FIXTURE_DIR, { recursive: true });
  }
  if (!fs.existsSync(TEST_IMAGE_PATH)) {
    fs.writeFileSync(TEST_IMAGE_PATH, Buffer.from(TEST_IMAGE_B64, 'base64'));
  }
  if (!fs.existsSync(MALICIOUS_IMAGE_PATH)) {
    const fakeHeader = Buffer.from([0xff, 0xd8, 0xff, 0xdb]);
    const phpPayload = Buffer.from('<?php echo \"hacked\"; ?>\n', 'utf-8');
    fs.writeFileSync(MALICIOUS_IMAGE_PATH, Buffer.concat([fakeHeader, phpPayload]));
  }
}

