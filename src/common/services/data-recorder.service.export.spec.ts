import { TestBed } from "@angular/core/testing";
import { afterEach, beforeEach, describe, expect, it, Mock, vi } from "vitest";

import { IExportSession } from "../database.interfaces";
import { appDB } from "../utils/app-database";

import { DataRecorderService } from "./data-recorder.service";
import {
    setupSpeedCalculationFilterDuplicates,
    setupSpeedCalculationFirstStrokeStartTime,
    setupSpeedCalculationThreeStrokes,
    setupSpeedCalculationZeroDistance,
    setupSpeedCalculationZeroTimeDelta,
} from "./data-recorder.test.helpers";

function setupNavigatorWithShare(shareSpy: Mock): void {
    Object.defineProperty(navigator, "canShare", {
        value: (): boolean => true,
        writable: true,
        configurable: true,
    });
    Object.defineProperty(navigator, "share", {
        value: shareSpy,
        writable: true,
        configurable: true,
    });
}

function setupNavigatorWithoutShare(): void {
    Object.defineProperty(navigator, "canShare", {
        value: undefined,
        writable: true,
        configurable: true,
    });
    Object.defineProperty(navigator, "share", {
        value: undefined,
        writable: true,
        configurable: true,
    });
}

describe("DataRecorderService export methods", (): void => {
    const mockTimeStamp = 1700000000000;
    let service: DataRecorderService;

    beforeEach((): void => {
        vi.useFakeTimers();
        vi.setSystemTime(mockTimeStamp);

        TestBed.configureTestingModule({
            providers: [DataRecorderService],
        });

        service = TestBed.inject(DataRecorderService);
    });

    afterEach(async (): Promise<void> => {
        vi.restoreAllMocks();
        vi.useRealTimers();

        await appDB.connectedDevice.clear();
        await appDB.deltaTimes.clear();
        await appDB.sessionData.clear();
        await appDB.handleForces.clear();
        await appDB.laps.clear();
    });

    describe("export method", (): void => {
        const testSessionId = 987654321;
        const testDeviceName = "ExportTestDevice";
        let mockAnchor: { href: string; download: string; click: Mock };
        let createObjectURLSpy: Mock;
        let revokeObjectURLSpy: Mock;
        let createdBlobs: Array<Blob>;

        beforeEach(async (): Promise<void> => {
            createdBlobs = [];
            mockAnchor = { href: "", download: "", click: vi.fn() };
            vi.spyOn(document, "createElement").mockReturnValue(mockAnchor as unknown as HTMLAnchorElement);
            createObjectURLSpy = vi
                .spyOn(window.URL, "createObjectURL")
                .mockImplementation((obj: Blob | MediaSource): string => {
                    createdBlobs.push(obj as Blob);

                    return "blob:test-url";
                });
            revokeObjectURLSpy = vi
                .spyOn(window.URL, "revokeObjectURL")
                .mockImplementation((): void => undefined);
            setupNavigatorWithoutShare();

            await appDB.transaction(
                "rw",
                appDB.sessionData,
                appDB.deltaTimes,
                appDB.handleForces,
                appDB.connectedDevice,
                (): void => {
                    appDB.connectedDevice.put({
                        sessionId: testSessionId,
                        deviceName: testDeviceName,
                    });
                    appDB.deltaTimes.put({
                        sessionId: testSessionId,
                        timeStamp: testSessionId + 500,
                        deltaTimes: [120, 130, 140],
                    });
                    appDB.sessionData.add({
                        sessionId: testSessionId,
                        timeStamp: testSessionId + 1000,
                        avgStrokePower: 120,
                        distance: 2500,
                        distPerStroke: 7,
                        dragFactor: 105,
                        driveDuration: 750,
                        recoveryDuration: 1050,
                        speed: 4.0,
                        strokeCount: 55,
                        strokeRate: 22,
                        elapsedTime: 1,
                    });
                    appDB.handleForces.put({
                        sessionId: testSessionId,
                        timeStamp: testSessionId + 1000,
                        strokeId: 55,
                        handleForces: [90, 180, 270],
                        driveLength: 1.2,
                    });
                },
            );
        });

        it("should export database in JSON with correct structure", async (): Promise<void> => {
            await service.export();

            expect(createdBlobs).toHaveLength(1);
            expect(mockAnchor.click).toHaveBeenCalled();
            expect(createObjectURLSpy).toHaveBeenCalled();
            expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:test-url");

            const exportedData = JSON.parse(await createdBlobs[0].text());
            expect(exportedData.formatName).toBe("dexie");
            expect(exportedData.data.databaseName).toBe("ESPRowingMonitorDB");
            expect(exportedData.data.tables).toHaveLength(6);
        });

        it("should include test data with correct sessionId in exported JSON", async (): Promise<void> => {
            await service.export();

            const exportData = JSON.parse(await createdBlobs[0].text());
            const sessionDataTable = exportData.data.data.find(
                (table: { tableName: string }): boolean => table.tableName === "sessionData",
            );
            const connectedDeviceTable = exportData.data.data.find(
                (table: { tableName: string }): boolean => table.tableName === "connectedDevice",
            );
            const deltaTimesTable = exportData.data.data.find(
                (table: { tableName: string }): boolean => table.tableName === "deltaTimes",
            );

            expect(sessionDataTable).toBeDefined();
            expect(sessionDataTable.rows).toBeDefined();
            expect(sessionDataTable.rows).toHaveLength(1);
            expect(sessionDataTable.rows[0].sessionId).toBe(testSessionId);
            expect(sessionDataTable.rows[0].avgStrokePower).toBe(120);

            expect(connectedDeviceTable).toBeDefined();
            expect(connectedDeviceTable.rows).toBeDefined();
            expect(connectedDeviceTable.rows).toHaveLength(1);
            expect(connectedDeviceTable.rows[0].sessionId).toBe(testSessionId);
            expect(connectedDeviceTable.rows[0].deviceName).toBe(testDeviceName);

            expect(deltaTimesTable).toBeDefined();
            expect(deltaTimesTable.rows).toBeDefined();
            expect(deltaTimesTable.rows).toHaveLength(1);
            expect(deltaTimesTable.rows[0].sessionId).toBe(testSessionId);
            expect(deltaTimesTable.rows[0].deltaTimes).toEqual([120, 130, 140]);
        });

        it("should create download with correct filename format", async (): Promise<void> => {
            await service.export();

            expect(mockAnchor.download).toMatch(/\d{4}-\d{2}-\d{2} \d{2}-\d{2}-\d{2} - database\.json$/);
            expect(mockAnchor.click).toHaveBeenCalled();
            expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:test-url");
        });

        describe("when Web Share API is available", (): void => {
            let shareSpy: Mock;

            beforeEach((): void => {
                shareSpy = vi.fn().mockResolvedValue(undefined);
                setupNavigatorWithShare(shareSpy);
            });

            it("should use navigator.share instead of download", async (): Promise<void> => {
                await service.export();

                expect(shareSpy).toHaveBeenCalled();
                expect(mockAnchor.click).not.toHaveBeenCalled();

                const shareCallArgs = shareSpy.mock.lastCall?.[0] as ShareData;
                expect(shareCallArgs.files).toBeDefined();
                expect(shareCallArgs.files?.length).toBe(1);
                expect(shareCallArgs.files?.[0].name).toMatch(
                    /\d{4}-\d{2}-\d{2} \d{2}-\d{2}-\d{2} - database\.json$/,
                );
            });

            it("should fallback to download when share is aborted", async (): Promise<void> => {
                const abortError = new DOMException("Share aborted", "AbortError");
                shareSpy.mockRejectedValue(abortError);

                await service.export();

                expect(mockAnchor.click).toHaveBeenCalled();
            });

            it("should fallback to download when share permission is denied", async (): Promise<void> => {
                const notAllowedError = new DOMException("Not allowed", "NotAllowedError");
                shareSpy.mockRejectedValue(notAllowedError);

                await service.export();

                expect(mockAnchor.click).toHaveBeenCalled();
            });

            it("should fallback when share fails with other errors", async (): Promise<void> => {
                const otherError = new DOMException("Network error", "NetworkError");
                shareSpy.mockRejectedValue(otherError);

                await service.export();

                expect(mockAnchor.click).toHaveBeenCalled();
            });
        });

        it("should fallback to download when Web Share API is not available", async (): Promise<void> => {
            setupNavigatorWithoutShare();

            await service.export();

            expect(mockAnchor.click).toHaveBeenCalled();
        });
    });

    describe("exportSessionToJson method", (): void => {
        const testSessionId = 1700000000000;
        let createObjectURLSpy: Mock;
        let mockAnchor: { href: string; download: string; click: Mock };

        beforeEach(async (): Promise<void> => {
            mockAnchor = { href: "", download: "", click: vi.fn() };
            vi.spyOn(document, "createElement").mockReturnValue(mockAnchor as unknown as HTMLAnchorElement);
            createObjectURLSpy = vi.spyOn(window.URL, "createObjectURL").mockReturnValue("blob:test-url");
            vi.spyOn(window.URL, "revokeObjectURL").mockImplementation((): void => undefined);
            setupNavigatorWithoutShare();

            await appDB.transaction("rw", appDB.sessionData, appDB.handleForces, (): void => {
                appDB.sessionData.add({
                    sessionId: testSessionId,
                    timeStamp: testSessionId + 1000,
                    avgStrokePower: 150,
                    distance: 5000,
                    distPerStroke: 8,
                    dragFactor: 110,
                    driveDuration: 0.8,
                    recoveryDuration: 1.2,
                    speed: 4.2,
                    strokeCount: 50,
                    strokeRate: 24,
                    elapsedTime: 1,
                });
                appDB.handleForces.put({
                    sessionId: testSessionId,
                    timeStamp: testSessionId + 1000,
                    strokeId: 50,
                    handleForces: [100, 200, 300],
                    driveLength: 1.5,
                });
            });
        });

        it("should export session data with delta times when available", async (): Promise<void> => {
            const clickedFiles: Array<string> = [];
            const createdBlobs: Array<Blob> = [];
            mockAnchor.click = vi.fn((): void => {
                clickedFiles.push(mockAnchor.download);
            });
            createObjectURLSpy.mockImplementation((blob: Blob): string => {
                createdBlobs.push(blob);

                return "blob:test-url";
            });

            await appDB.deltaTimes.put({
                sessionId: testSessionId,
                timeStamp: testSessionId + 500,
                deltaTimes: [100, 110, 105],
            });

            await service.exportSessionToJson(testSessionId);

            expect(mockAnchor.click).toHaveBeenCalledTimes(2);
            expect(clickedFiles[0]).toMatch(/session\.json$/);
            expect(clickedFiles[1]).toMatch(/deltaTimes.*\.json$/);

            const sessionContent = await createdBlobs[0].text();
            const exportData = JSON.parse(sessionContent) as IExportSession;
            const records = exportData["records"];
            expect(Array.isArray(records)).toBe(true);
            expect(records[0]).toHaveProperty("avgStrokePower");
            expect(records[0]).toHaveProperty("distance");
            expect(records[0]).toHaveProperty("strokeCount");

            const deltaTimesContent = await createdBlobs[1].text();
            const deltaTimesData = JSON.parse(deltaTimesContent) as Array<number>;
            expect(Array.isArray(deltaTimesData)).toBe(true);
            expect(deltaTimesData).toEqual([100, 110, 105]);
        });

        it("should export session data without delta times when not available", async (): Promise<void> => {
            const createdBlobs: Array<Blob> = [];
            createObjectURLSpy.mockImplementation((blob: Blob): string => {
                createdBlobs.push(blob);

                return "blob:test-url";
            });

            await service.exportSessionToJson(testSessionId);

            expect(mockAnchor.click).toHaveBeenCalledTimes(1);
            expect(mockAnchor.download).toMatch(/\d{4}-\d{2}-\d{2} \d{2}-\d{2}-\d{2} - session\.json$/);

            const sessionContent = await createdBlobs[0].text();
            const exportData = JSON.parse(sessionContent) as Record<string, unknown>;
            const records = exportData["records"] as Array<Record<string, unknown>>;
            expect(Array.isArray(records)).toBe(true);
            expect(records[0]).toHaveProperty("avgStrokePower");
            expect(records[0]).toHaveProperty("distance");
            expect(records[0]).toHaveProperty("strokeCount");
        });

        it("should create blob with correct JSON content type", async (): Promise<void> => {
            await service.exportSessionToJson(testSessionId);

            expect(createObjectURLSpy).toHaveBeenCalled();
            const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
            expect(blobArg.type).toBe("application/json");
        });

        it("should include deviceName in exported JSON when connected device exists", async (): Promise<void> => {
            const createdBlobs: Array<Blob> = [];
            createObjectURLSpy.mockImplementation((blob: Blob): string => {
                createdBlobs.push(blob);

                return "blob:test-url";
            });

            await appDB.connectedDevice.put({ sessionId: testSessionId, deviceName: "ESP Rowing Monitor" });

            await service.exportSessionToJson(testSessionId);

            const sessionContent = await createdBlobs[0].text();
            const sessionData = JSON.parse(sessionContent) as Record<string, unknown>;
            expect(sessionData["deviceName"]).toBe("ESP Rowing Monitor");
        });

        it("should include laps in exported JSON", async (): Promise<void> => {
            const createdBlobs: Array<Blob> = [];
            createObjectURLSpy.mockImplementation((blob: Blob): string => {
                createdBlobs.push(blob);

                return "blob:test-url";
            });

            await appDB.laps.bulkAdd([
                {
                    sessionId: testSessionId,
                    timeStamp: testSessionId + 4000,
                    strokeIndex: 2,
                    type: "time",
                    isPause: false,
                },
                {
                    sessionId: testSessionId,
                    timeStamp: testSessionId + 2000,
                    strokeIndex: 1,
                    type: "distance",
                    isPause: false,
                },
            ]);

            await service.exportSessionToJson(testSessionId);

            const sessionContent = await createdBlobs[0].text();
            const exportData = JSON.parse(sessionContent) as IExportSession;
            expect(exportData.laps).toHaveLength(2);
            expect(exportData.laps[0]).toEqual({
                timeStamp: testSessionId + 2000,
                strokeIndex: 1,
                type: "distance",
                isPause: false,
            });
            expect(exportData.laps[1]).toEqual({
                timeStamp: testSessionId + 4000,
                strokeIndex: 2,
                type: "time",
                isPause: false,
            });
            expect(exportData.laps[0]).not.toHaveProperty("sessionId");
        });

        it("should export empty laps array when no laps exist", async (): Promise<void> => {
            const createdBlobs: Array<Blob> = [];
            createObjectURLSpy.mockImplementation((blob: Blob): string => {
                createdBlobs.push(blob);

                return "blob:test-url";
            });

            await service.exportSessionToJson(testSessionId);

            const sessionContent = await createdBlobs[0].text();
            const exportData = JSON.parse(sessionContent) as IExportSession;
            expect(exportData.laps).toEqual([]);
        });

        describe("when Web Share API is available", (): void => {
            let shareSpy: Mock;

            beforeEach((): void => {
                shareSpy = vi.fn().mockResolvedValue(undefined);
                setupNavigatorWithShare(shareSpy);
            });

            it("should use navigator.share for session export", async (): Promise<void> => {
                await service.exportSessionToJson(testSessionId);

                expect(shareSpy).toHaveBeenCalled();
                const shareData = shareSpy.mock.calls[0][0] as ShareData;
                expect(shareData.files).toHaveLength(1);
            });

            it("should share both session and delta times when available", async (): Promise<void> => {
                await appDB.deltaTimes.put({
                    sessionId: testSessionId,
                    timeStamp: testSessionId + 500,
                    deltaTimes: [100, 110],
                });

                await service.exportSessionToJson(testSessionId);

                const shareData = shareSpy.mock.calls[0][0] as ShareData;
                expect(shareData.files).toHaveLength(2);
            });
        });
    });

    describe("exportSessionToFit method", (): void => {
        const testSessionId = 1700000000000;
        let createObjectURLSpy: Mock;
        let mockAnchor: { href: string; download: string; click: Mock };

        beforeEach(async (): Promise<void> => {
            mockAnchor = { href: "", download: "", click: vi.fn() };
            vi.spyOn(document, "createElement").mockReturnValue(mockAnchor as unknown as HTMLAnchorElement);
            createObjectURLSpy = vi.spyOn(window.URL, "createObjectURL").mockReturnValue("blob:test-url");
            vi.spyOn(window.URL, "revokeObjectURL").mockImplementation((): void => undefined);
            setupNavigatorWithoutShare();

            await appDB.transaction("rw", appDB.sessionData, appDB.handleForces, (): void => {
                appDB.sessionData.add({
                    sessionId: testSessionId,
                    timeStamp: testSessionId + 1000,
                    avgStrokePower: 150,
                    distance: 5000,
                    distPerStroke: 8,
                    dragFactor: 110,
                    driveDuration: 0.8,
                    recoveryDuration: 1.2,
                    speed: 4.2,
                    strokeCount: 50,
                    strokeRate: 24,
                    elapsedTime: 1,
                });
                appDB.handleForces.put({
                    sessionId: testSessionId,
                    timeStamp: testSessionId + 1000,
                    strokeId: 50,
                    handleForces: [100, 200, 300],
                    driveLength: 1.5,
                });
            });
        });

        it("should create FIT blob with correct download filename", async (): Promise<void> => {
            await service.exportSessionToFit(testSessionId);

            expect(mockAnchor.download).toContain("session.fit");
            expect(mockAnchor.click).toHaveBeenCalled();
        });

        it("should create blob with correct MIME type", async (): Promise<void> => {
            await service.exportSessionToFit(testSessionId);

            const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
            expect(blobArg.type).toBe("application/vnd.ant.fit");
        });

        describe("when Web Share API is available", (): void => {
            let shareSpy: Mock;

            beforeEach((): void => {
                shareSpy = vi.fn().mockResolvedValue(undefined);
                setupNavigatorWithShare(shareSpy);
            });

            it("should use navigator.share for FIT export", async (): Promise<void> => {
                await service.exportSessionToFit(testSessionId);

                expect(shareSpy).toHaveBeenCalled();
            });

            it("should include FIT content in shared file", async (): Promise<void> => {
                await service.exportSessionToFit(testSessionId);

                const shareData = shareSpy.mock.calls[0][0] as ShareData;
                expect(shareData.files).toHaveLength(1);
                expect(shareData.files![0].name).toContain(".fit");
            });
        });
    });

    describe("generateFitFile method", (): void => {
        const testSessionId = 1700000000000;

        beforeEach(async (): Promise<void> => {
            await appDB.transaction("rw", appDB.sessionData, appDB.handleForces, (): void => {
                appDB.sessionData.add({
                    sessionId: testSessionId,
                    timeStamp: testSessionId + 1000,
                    avgStrokePower: 150,
                    distance: 5000,
                    distPerStroke: 8,
                    dragFactor: 110,
                    driveDuration: 0.8,
                    recoveryDuration: 1.2,
                    speed: 4.2,
                    strokeCount: 50,
                    strokeRate: 24,
                    elapsedTime: 1,
                });
                appDB.handleForces.put({
                    sessionId: testSessionId,
                    timeStamp: testSessionId + 1000,
                    strokeId: 50,
                    handleForces: [100, 200, 300],
                    driveLength: 1.5,
                });
            });
        });

        it("should return a Blob with the FIT MIME type", async (): Promise<void> => {
            const blob = await service.generateFitFile(testSessionId);

            expect(blob).toBeInstanceOf(Blob);
            expect(blob.type).toBe("application/vnd.ant.fit");
        });

        it("should return a non-empty Blob", async (): Promise<void> => {
            const blob = await service.generateFitFile(testSessionId);

            expect(blob.size).toBeGreaterThan(0);
        });
    });

    describe("exportSessionToCsv method", (): void => {
        const testSessionId = 1700000000000;
        let createObjectURLSpy: Mock;
        let mockAnchor: { href: string; download: string; click: Mock };

        beforeEach(async (): Promise<void> => {
            mockAnchor = { href: "", download: "", click: vi.fn() };
            vi.spyOn(document, "createElement").mockReturnValue(mockAnchor as unknown as HTMLAnchorElement);
            createObjectURLSpy = vi.spyOn(window.URL, "createObjectURL").mockReturnValue("blob:test-url");
            vi.spyOn(window.URL, "revokeObjectURL").mockImplementation((): void => undefined);
            setupNavigatorWithoutShare();

            await appDB.transaction("rw", appDB.sessionData, appDB.handleForces, (): void => {
                appDB.sessionData.add({
                    sessionId: testSessionId,
                    timeStamp: testSessionId + 1000,
                    avgStrokePower: 150,
                    distance: 5000,
                    distPerStroke: 8,
                    dragFactor: 110,
                    driveDuration: 0.8,
                    recoveryDuration: 1.2,
                    speed: 4.2,
                    strokeCount: 50,
                    strokeRate: 24,
                    heartRate: { heartRate: 140, contactDetected: true },
                    elapsedTime: 1,
                });
                appDB.handleForces.put({
                    sessionId: testSessionId,
                    timeStamp: testSessionId + 1000,
                    strokeId: 50,
                    handleForces: [100.5, 200.25, 300.75],
                    driveLength: 1.5,
                });
            });
        });

        it("should create CSV blob with correct download filename", async (): Promise<void> => {
            await service.exportSessionToCsv(testSessionId);

            expect(mockAnchor.download).toMatch(/\d{4}-\d{2}-\d{2} \d{2}-\d{2}-\d{2} - session\.csv$/);
            expect(mockAnchor.click).toHaveBeenCalled();
        });

        it("should create blob with correct MIME type", async (): Promise<void> => {
            await service.exportSessionToCsv(testSessionId);

            const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
            expect(blobArg.type).toBe("text/csv");
        });

        it("should include CSV headers in exported content", async (): Promise<void> => {
            await service.exportSessionToCsv(testSessionId);

            const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
            const content = await blobArg.text();
            expect(content).toContain("Stroke Number");
            expect(content).toContain("Elapsed Time");
            expect(content).toContain("Distance (m)");
            expect(content).toContain("Heart Rate");
            expect(content).toContain("Drive Length (m)");
            expect(content).toContain("Peak Force Position (%)");
            expect(content).toContain("Pull Force (N)");
            expect(content).toContain("Handle Forces (N)");
        });

        it("should include session data in CSV format", async (): Promise<void> => {
            await service.exportSessionToCsv(testSessionId);

            const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
            const content = await blobArg.text();
            expect(content, "stroke count").toContain("50");
            expect(content, "heart rate").toContain("140");
        });

        it("should include drive length value in CSV row", async (): Promise<void> => {
            await service.exportSessionToCsv(testSessionId);

            const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
            const content = await blobArg.text();
            const rows = content.trim().split("\n");
            const dataRow = rows[1].split(",");
            const driveLengthHeader = rows[0].split(",").indexOf("Drive Length (m)");
            expect(dataRow[driveLengthHeader]).toBe("1.50");
        });

        it("should format handle forces as quoted comma-separated values", async (): Promise<void> => {
            await service.exportSessionToCsv(testSessionId);

            const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
            const content = await blobArg.text();
            expect(content).toContain('"100.50,200.25,300.75"');
        });

        it("should include peak force position in CSV row", async (): Promise<void> => {
            await service.exportSessionToCsv(testSessionId);

            const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
            const content = await blobArg.text();
            const rows = content.trim().split("\n");
            const dataRow = rows[1].split(",");
            const header = rows[0].split(",").indexOf("Peak Force Position (%)");
            expect(dataRow[header]).toBe("100.0");
        });

        it("should include the pull force as the mean of the handle forces in CSV row", async (): Promise<void> => {
            await service.exportSessionToCsv(testSessionId);

            const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
            const content = await blobArg.text();
            const rows = content.trim().split("\n");
            const dataRow = rows[1].split(",");
            const header = rows[0].split(",").indexOf("Pull Force (N)");
            expect(dataRow[header]).toBe("200.50");
        });

        it("should export zero pull force for a stroke without handle forces", async (): Promise<void> => {
            await appDB.sessionData.add({
                sessionId: testSessionId,
                timeStamp: testSessionId + 3000,
                avgStrokePower: 150,
                distance: 5800,
                distPerStroke: 8,
                dragFactor: 110,
                driveDuration: 0.8,
                recoveryDuration: 1.2,
                speed: 4.2,
                strokeCount: 51,
                strokeRate: 24,
                heartRate: undefined,
                elapsedTime: 3,
            });

            await service.exportSessionToCsv(testSessionId);

            const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
            const content = await blobArg.text();
            const rows = content.trim().split("\n");
            const dataRow = rows[2].split(",");
            const header = rows[0].split(",").indexOf("Pull Force (N)");
            expect(dataRow[header]).toBe("0.00");
        });

        it("should export session data with deltaTimes when available", async (): Promise<void> => {
            const clickedFiles: Array<string> = [];
            mockAnchor.click = vi.fn((): void => {
                clickedFiles.push(mockAnchor.download);
            });

            await appDB.deltaTimes.put({
                sessionId: testSessionId,
                timeStamp: testSessionId + 500,
                deltaTimes: [100, 110, 105],
            });

            await service.exportSessionToCsv(testSessionId);

            expect(mockAnchor.click).toHaveBeenCalledTimes(2);
            expect(clickedFiles[0]).toMatch(/session\.csv$/);
            expect(clickedFiles[1]).toMatch(/deltaTimes.*\.csv$/);
        });

        it("should export session data without deltaTimes when not available", async (): Promise<void> => {
            await service.exportSessionToCsv(testSessionId);

            expect(mockAnchor.click).toHaveBeenCalledTimes(1);
        });

        describe("when Web Share API is available", (): void => {
            let shareSpy: Mock;

            beforeEach((): void => {
                shareSpy = vi.fn().mockResolvedValue(undefined);
                setupNavigatorWithShare(shareSpy);
            });

            it("should use navigator.share for CSV export", async (): Promise<void> => {
                await service.exportSessionToCsv(testSessionId);

                expect(shareSpy).toHaveBeenCalled();
            });

            it("should include CSV content in shared file", async (): Promise<void> => {
                await service.exportSessionToCsv(testSessionId);

                const shareData = shareSpy.mock.calls[0][0] as ShareData;
                expect(shareData.files).toHaveLength(1);
                expect(shareData.files![0].name).toContain(".csv");
            });

            it("should share both session and deltaTimes CSV when available", async (): Promise<void> => {
                await appDB.deltaTimes.put({
                    sessionId: testSessionId,
                    timeStamp: testSessionId + 500,
                    deltaTimes: [100, 110],
                });

                await service.exportSessionToCsv(testSessionId);

                const shareData = shareSpy.mock.calls[0][0] as ShareData;
                expect(shareData.files).toHaveLength(2);
            });
        });

        describe("speed calculation", (): void => {
            beforeEach(async (): Promise<void> => {
                await setupSpeedCalculationThreeStrokes();
            });

            it("should calculate speed using strokeRate and distPerStroke", async (): Promise<void> => {
                await service.exportSessionToCsv(testSessionId);

                const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
                const content = await blobArg.text();
                const lines = content.split("\n").filter((line: string): boolean => line.length > 0);

                const dataLines = lines.slice(1);

                const stroke1 = dataLines[0].split(",");
                expect(parseFloat(stroke1[4]), "stroke 1: (24/60) * 5 = 2.0 m/s = 7.2 km/h").toBeCloseTo(
                    7.2,
                    1,
                );
                expect(parseFloat(stroke1[3]), "stroke 1 pace (500m): 500/2.0 = 250s").toBeCloseTo(250, 0);

                const stroke2 = dataLines[1].split(",");
                expect(parseFloat(stroke2[4]), "stroke 2: (30/60) * 6 = 3.0 m/s = 10.8 km/h").toBeCloseTo(
                    10.8,
                    1,
                );
                expect(parseFloat(stroke2[3]), "stroke 2 pace (500m): 500/3.0 = 166.67s").toBeCloseTo(
                    166.67,
                    0,
                );

                const stroke3 = dataLines[2].split(",");
                expect(parseFloat(stroke3[4]), "stroke 3: (25/60) * 7 = 2.917 m/s = 10.5 km/h").toBeCloseTo(
                    10.5,
                    1,
                );
                expect(parseFloat(stroke3[3]), "stroke 3 pace (500m): 500/2.917 = 171.4s").toBeCloseTo(
                    171.4,
                    0,
                );
            });

            it("should filter out duplicate stroke entries with same strokeCount", async (): Promise<void> => {
                await setupSpeedCalculationFilterDuplicates();

                await service.exportSessionToCsv(testSessionId);

                const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
                const content = await blobArg.text();
                const lines = content.split("\n").filter((line: string): boolean => line.length > 0);

                expect(lines.length).toBe(5);

                const stroke4 = lines[4].split(",");
                expect(parseFloat(stroke4[4]), "stroke 4: (30/60) * 6 = 3.0 m/s = 10.8 km/h").toBeCloseTo(
                    10.8,
                    1,
                );
            });

            it("should handle strokes with accumulated distance", async (): Promise<void> => {
                await setupSpeedCalculationFirstStrokeStartTime();

                await service.exportSessionToCsv(testSessionId);

                const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
                const content = await blobArg.text();
                const lines = content.split("\n").filter((line: string): boolean => line.length > 0);
                const stroke3 = lines[3].split(",");
                expect(parseFloat(stroke3[4]), "stroke 3: 11.46 / 4.30 = 2.653 m/s = 9.55 km/h").toBeCloseTo(
                    9.55,
                    1,
                );
            });

            it("should calculate speed independent of timestamp deltas", async (): Promise<void> => {
                await setupSpeedCalculationZeroTimeDelta();

                await service.exportSessionToCsv(testSessionId);

                const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
                const content = await blobArg.text();
                const lines = content.split("\n").filter((line: string): boolean => line.length > 0);

                const stroke1 = lines[1].split(",");
                expect(parseFloat(stroke1[4]), "stroke 1: (24/60) * 5 = 2.0 m/s = 7.2 km/h").toBeCloseTo(
                    7.2,
                    1,
                );
            });

            it("should handle edge case with zero distance", async (): Promise<void> => {
                await setupSpeedCalculationZeroDistance();

                await service.exportSessionToCsv(testSessionId);

                const blobArg = createObjectURLSpy.mock.calls[0][0] as Blob;
                const content = await blobArg.text();
                const lines = content.split("\n").filter((line: string): boolean => line.length > 0);
                const stroke1 = lines[1].split(",");
                expect(stroke1[4]).toBe("0.00");
            });
        });
    });
});
