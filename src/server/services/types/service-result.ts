export type ServiceError = {
	/** NOT_FOUND maps to a 404 in the API. Every other code maps to a 500. */
	code: string;
	/** Shown to users, so keep internal details out of it. */
	message: string;
};

export type ServiceResult<T> = { success: true; data: T } | { success: false; error: ServiceError };

/** Extract the data type from a ServiceResult */
export type UnwrapServiceResult<T> = T extends ServiceResult<infer U> ? U : never;
