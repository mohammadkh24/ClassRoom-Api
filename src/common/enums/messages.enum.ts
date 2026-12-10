export enum authMessages {
  EMAIL_ALREADY_EXISTS = 'این ایمیل قبلاً ثبت شده است',
  INVALID_CREDENTIALS = 'ایمیل یا رمز عبور اشتباه است',
  REGISTER_SUCCESS = 'ثبت‌نام با موفقیت انجام شد',
  LOGIN_SUCCESS = 'ورود با موفقیت انجام شد',
}

export enum userMessages {
  USER_NOT_FOUND = 'کاربر موردنظر پیدا نشد',
  UPDATE_FORBIDDEN = 'شما اجازه ویرایش این کاربر را ندارید',
  DELETE_SUCCESS = 'کاربر با موفقیت حذف شد',
}

export enum meetingMessages {
  NOT_FOUND = 'جلسه موردنظر پیدا نشد',
  UPDATE_FORBIDDEN = 'شما اجازه مدیریت این جلسه را ندارید',
  ONLY_SCHEDULED_CAN_UPDATE = 'فقط جلسات زمان‌بندی‌شده قابل ویرایش یا حذف هستند',
  SCHEDULED_AT_MUST_BE_FUTURE = 'زمان برگزاری جلسه باید در آینده باشد',
  DELETE_SUCCESS = 'جلسه با موفقیت حذف شد',
}
