import { createDirSchema, createFileSchema, deleteSchema, editFileSchema, renameSchema, uploadFileSchema, wgetSchema } from "src/type & schema/schema/filemanager";
import { describe, expect, it } from "vitest";


describe("FileManager Schemas", () => {
  describe("createFileSchema", () => {
    it("should accept valid data", () => {
      const result = createFileSchema.safeParse({
        filename: "test.txt",
        path: "/",
        content: "hello",
      });

      expect(result.success).toBe(true);
    });

    it("should allow missing content", () => {
      const result = createFileSchema.safeParse({
        filename: "test.txt",
        path: "/",
      });

      expect(result.success).toBe(true);
    });

    it("should reject missing filename", () => {
      const result = createFileSchema.safeParse({
        path: "/",
      });

      expect(result.success).toBe(false);
    });

    it("should reject missing path", () => {
      const result = createFileSchema.safeParse({
        filename: "test.txt",
      });

      expect(result.success).toBe(false);
    });
  });

  describe("createDirSchema", () => {
    it("should accept valid data", () => {
      expect(
        createDirSchema.safeParse({
          dirname: "world",
          path: "/",
        }).success,
      ).toBe(true);
    });

    it("should reject missing dirname", () => {
      expect(
        createDirSchema.safeParse({
          path: "/",
        }).success,
      ).toBe(false);
    });

    it("should reject missing path", () => {
      expect(
        createDirSchema.safeParse({
          dirname: "world",
        }).success,
      ).toBe(false);
    });
  });

  describe("deleteSchema", () => {
    it("should accept valid data", () => {
      expect(
        deleteSchema.safeParse({
          paths: ["a.txt", "b.txt"],
        }).success,
      ).toBe(true);
    });

    it("should reject missing paths", () => {
      expect(
        deleteSchema.safeParse({}).success,
      ).toBe(false);
    });
  });

  describe("renameSchema", () => {
    it("should accept valid data", () => {
      expect(
        renameSchema.safeParse({
          path: "old.txt",
          newPath: "new.txt",
        }).success,
      ).toBe(true);
    });

    it("should reject missing newPath", () => {
      expect(
        renameSchema.safeParse({
          path: "old.txt",
        }).success,
      ).toBe(false);
    });
  });

  describe("editFileSchema", () => {
    it("should accept valid data", () => {
      expect(
        editFileSchema.safeParse({
          path: "test.txt",
          newContent: "Hello",
        }).success,
      ).toBe(true);
    });

    it("should reject missing newContent", () => {
      expect(
        editFileSchema.safeParse({
          path: "test.txt",
        }).success,
      ).toBe(false);
    });
  });

  describe("uploadFileSchema", () => {
    it("should accept valid data", () => {
      expect(
        uploadFileSchema.safeParse({
          path: "/",
        }).success,
      ).toBe(true);
    });

    it("should reject missing path", () => {
      expect(
        uploadFileSchema.safeParse({}).success,
      ).toBe(false);
    });
  });

  describe("wgetSchema", () => {
    it("should accept valid data", () => {
      expect(
        wgetSchema.safeParse({
          url: "https://example.com/file.jar",
          path: "mods/file.jar",
        }).success,
      ).toBe(true);
    });

    it("should reject invalid url", () => {
      expect(
        wgetSchema.safeParse({
          url: "not-a-url",
          path: "mods/file.jar",
        }).success,
      ).toBe(false);
    });

    it("should reject missing path", () => {
      expect(
        wgetSchema.safeParse({
          url: "https://example.com/file.jar",
        }).success,
      ).toBe(false);
    });
  });
});