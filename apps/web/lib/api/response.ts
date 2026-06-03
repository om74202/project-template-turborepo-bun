import { NextResponse } from "next/server";

const API_VERSION = "v1";

type ApiMeta = {
  apiVersion?: string;
  [key: string]: unknown;
};

export function apiSuccess<T>(data: T, status = 200, meta?: ApiMeta) {
  return NextResponse.json(
    {
      success: true,
      data,
      error: null,
      meta: {
        apiVersion: API_VERSION,
        ...meta,
      },
    },
    { status },
  );
}

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
  meta?: ApiMeta,
) {
  return NextResponse.json(
    {
      success: false,
      data: null,
      error: {
        code,
        message,
        details: details ?? null,
      },
      meta: {
        apiVersion: API_VERSION,
        ...meta,
      },
    },
    { status },
  );
}
