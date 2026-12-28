// Pure validation for the public contact form payload.
import { cleanText, isValidEmail } from "../validation";

export type ContactPayload = {
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  orderNumber: string;
  message: string;
  website: string;
  formToken: string;
};

export type ContactValidationResult =
  | { ok: true; value: ContactPayload }
  | { ok: false; field: string; message: string };

export function validateContactInput(input: unknown): ContactValidationResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, field: "form", message: "Invalid request." };
  }
  const obj = input as Record<string, unknown>;

  // Honeypot: hidden field real users never fill in.
  if (typeof obj.website === "string" && obj.website.trim() !== "") {
    return {
      ok: false,
      field: "form",
      message: "We couldn't send your message. Please refresh the page and try again.",
    };
  }
  if (obj.website !== undefined && obj.website !== null && typeof obj.website !== "string") {
    return { ok: false, field: "form", message: "Invalid request." };
  }

  const fullName = cleanText(obj.fullName, 100);
  if (fullName === null || !fullName) {
    return { ok: false, field: "fullName", message: "Please enter your full name." };
  }

  if (typeof obj.email !== "string" || !isValidEmail(obj.email)) {
    return {
      ok: false,
      field: "email",
      message: "Please enter a valid email address.",
    };
  }
  const email = obj.email.trim();

  let phone = "";
  if (obj.phone !== undefined && obj.phone !== null && obj.phone !== "") {
    const cleanedPhone = cleanText(obj.phone, 40);
    if (
      cleanedPhone === null ||
      !cleanedPhone ||
      !/^[+0-9().\-\s]{6,40}$/.test(cleanedPhone) ||
      cleanedPhone.replace(/\D/g, "").length < 6
    ) {
      return {
        ok: false,
        field: "phone",
        message: "Please enter a valid phone number or leave this field blank.",
      };
    }
    phone = cleanedPhone;
  }

  const subject = cleanText(obj.subject, 150);
  if (subject === null || !subject) {
    return { ok: false, field: "subject", message: "Please enter a subject." };
  }

  let orderNumber = "";
  if (
    obj.orderNumber !== undefined &&
    obj.orderNumber !== null &&
    obj.orderNumber !== ""
  ) {
    const cleanedOrder = cleanText(obj.orderNumber, 40);
    if (cleanedOrder === null) {
      return {
        ok: false,
        field: "orderNumber",
        message: "Order number must be 40 characters or fewer.",
      };
    }
    if (cleanedOrder && !/^[A-Za-z0-9#&/_\-\s.]{1,40}$/.test(cleanedOrder)) {
      return {
        ok: false,
        field: "orderNumber",
        message: "Enter a valid order number (e.g. #1001).",
      };
    }
    orderNumber = cleanedOrder;
  }

  const message = cleanText(obj.message, 5000, { multiline: true });
  if (message === null) {
    return {
      ok: false,
      field: "message",
      message: "Your message must be 5,000 characters or fewer.",
    };
  }
  if (message.length < 10) {
    return {
      ok: false,
      field: "message",
      message: "Please enter a message of at least 10 characters.",
    };
  }

  const formToken =
    typeof obj.formToken === "string" ? obj.formToken.trim() : "";
  if (!formToken || formToken.length > 200) {
    return {
      ok: false,
      field: "form",
      message: "Your form session is invalid. Please refresh the page and try again.",
    };
  }

  return {
    ok: true,
    value: {
      fullName,
      email,
      phone,
      subject,
      orderNumber,
      message,
      website: "",
      formToken,
    },
  };
}
