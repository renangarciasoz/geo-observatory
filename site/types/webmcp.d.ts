/**
 * The WebMCP declarative attributes (Chrome's declarative API, a draft,
 * checked 2026-11-30: a form gets a tool name and a tool description, and
 * its fields act as the tool's parameters, each with its own description).
 * React passes unknown lower-case attributes to the DOM; this file lets the
 * check form carry them without a cast (components/Composer.tsx).
 */
import "react";

/* eslint-disable @typescript-eslint/no-unused-vars -- the type parameter must match React's own declarations for the interfaces to merge */
declare module "react" {
  interface FormHTMLAttributes<T> {
    toolname?: string;
    tooldescription?: string;
  }
  interface InputHTMLAttributes<T> {
    toolparamdescription?: string;
  }
  interface SelectHTMLAttributes<T> {
    toolparamdescription?: string;
  }
  interface TextareaHTMLAttributes<T> {
    toolparamdescription?: string;
  }
}
