import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("uses the crop output file without Android 13's broken typed Parcelable reader", () => {
  const contract = readFileSync(
    "node_modules/expo-image-picker/android/src/main/java/expo/modules/imagepicker/contracts/CropImageContract.kt",
    "utf8",
  );
  expect(contract).not.toContain("getParcelableExtra(");
  expect(contract).toContain("input.outputFile.getContentUri(");
  expect(contract).toContain("ImagePickerContractResult.Cancelled");
  expect(contract).toContain("ImagePickerContractResult.Error");
  expect(contract).toContain("ImagePickerContractResult.Success");
});
