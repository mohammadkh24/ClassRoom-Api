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
  START_SUCCESS = 'جلسه با موفقیت شروع شد',
  END_SUCCESS = 'جلسه با موفقیت به پایان رسید',
  ONLY_SCHEDULED_CAN_START = 'فقط جلسات زمان‌بندی‌شده قابل شروع هستند',
  ONLY_LIVE_CAN_END = 'فقط جلسات در حال برگزاری قابل پایان دادن هستند',
}

export enum participantMessages {
  MEETING_NOT_FOUND = 'جلسه موردنظر پیدا نشد',
  PARTICIPANT_NOT_FOUND = 'شرکت‌کننده موردنظر پیدا نشد',
  ALREADY_JOINED = 'شما قبلاً وارد این جلسه شده‌اید',
  MEETING_ENDED = 'این جلسه به پایان رسیده است',
  MEETING_FULL = 'ظرفیت جلسه تکمیل شده است',
  GUEST_ACCESS_DISABLED = 'امکان ورود مهمان به این جلسه وجود ندارد',
  JOIN_SUCCESS = 'با موفقیت وارد جلسه شدید',
  LEAVE_SUCCESS = 'با موفقیت از جلسه خارج شدید',
  REMOVE_SUCCESS = 'شرکت‌کننده با موفقیت از جلسه حذف شد',
  HOST_CANNOT_LEAVE = 'میزبان نمی‌تواند از این مسیر خارج شود',
  FORBIDDEN = 'شما اجازه انجام این عملیات را ندارید',
  APPROVAL_REQUIRED = 'برای ورود به این جلسه باید درخواست ارسال کنید',
}

export enum joinRequestMessages {
  MEETING_NOT_FOUND = 'جلسه موردنظر پیدا نشد',
  REQUEST_NOT_FOUND = 'درخواست ورود موردنظر پیدا نشد',
  HOST_ONLY = 'فقط میزبان جلسه اجازه بررسی درخواست‌ها را دارد',
  APPROVAL_NOT_REQUIRED = 'ورود به این جلسه نیاز به تأیید میزبان ندارد',
  APPROVAL_REQUIRED = 'برای ورود به این جلسه باید درخواست ارسال کنید',
  GUEST_ACCESS_DISABLED = 'امکان ورود مهمان به این جلسه وجود ندارد',
  ALREADY_JOINED = 'شما قبلاً وارد این جلسه شده‌اید',
  ALREADY_PENDING = 'درخواست ورود شما در انتظار بررسی است',
  MEETING_ENDED = 'این جلسه به پایان رسیده است',
  MEETING_FULL = 'ظرفیت جلسه تکمیل شده است',
  REQUEST_NOT_PENDING = 'این درخواست قبلاً بررسی شده است',
  APPROVE_SUCCESS = 'درخواست ورود با موفقیت تأیید شد',
  REJECT_SUCCESS = 'درخواست ورود با موفقیت رد شد',
}

export enum liveKitMessages {
  MEETING_NOT_FOUND = 'جلسه مورد نظر یافت نشد.',
  MEETING_NOT_LIVE = 'این جلسه در حال برگزاری نیست.',
  USER_NOT_FOUND = 'کاربر مورد نظر یافت نشد.',
  NOT_ACTIVE_PARTICIPANT = 'شما عضو فعال این جلسه نیستید.',
  MEETING_ACCESS_DENIED = 'شما به این جلسه دسترسی ندارید.',
}

export enum webhookMessages {
  INVALID_SIGNATURE = 'امضای درخواست Webhook معتبر نیست.',
}
