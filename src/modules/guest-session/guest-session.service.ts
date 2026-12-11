import { Injectable } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'crypto';

@Injectable()
export class GuestSessionService {
  createCredentials() {
    const guestId = randomUUID();
    const guestToken = randomBytes(32).toString('hex');

    const guestTokenHash = createHash('sha256')
      .update(guestToken)
      .digest('hex');

    return {
      guestId,
      guestToken,
      guestTokenHash,
    };
  }
}
