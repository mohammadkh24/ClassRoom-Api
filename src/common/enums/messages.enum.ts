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
