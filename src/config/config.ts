import { ConfigModule, registerAs } from '@nestjs/config';

export enum configKeys {
  App = 'app',
  Db = 'db',
  Jwt = 'jwt',
  Livekit = 'livekit'
}

export const appConfig = registerAs(configKeys.App, () => ({
  port: Number(process.env.PORT) || 3000,
}));

export const dbConfig = registerAs(configKeys.Db, () => ({
  port: Number(process.env.DB_PORT) || 5432,
  host: process.env.DB_HOST,
  username: process.env.DB_USER,
  password: process.env.DB_PASS as string,
  database: process.env.DB_NAME,
}));

export const JwtConfig = registerAs(configKeys.Jwt, () => {
  const accessTokenSecret = process.env.ACCESS_TOKEN_SECRET;
  const refreshTokenSecret = process.env.REFRESH_TOKEN_SECRET;

  if (!accessTokenSecret || !refreshTokenSecret) {
    throw new Error('JWT secrets are not configured');
  }

  return {
    accessTokenSecret,
    refreshTokenSecret,
  };
});

export const LivekitConfig = registerAs(configKeys.Livekit, () => ({
  livekit_url: process.env.LIVEKIT_URL,
  livekit_api_key: process.env.LIVEKIT_API_KEY,
  livekit_api_secret: process.env.LIVEKIT_API_SECRET,
}));

export const configurations = [appConfig, dbConfig, JwtConfig];
