import { getWebphoneToken } from "./api";

declare const Twilio: {
  Device: new (token: string, opts: { edge: string }) => TwilioDevice;
};

interface TwilioDevice {
  on(event: string, handler: (...args: unknown[]) => void): void;
  connect(opts: { params: { phone: string } }): Promise<TwilioCall>;
}

interface TwilioCall {
  on(event: string, handler: (...args: unknown[]) => void): void;
  disconnect(): void;
}

let call: TwilioCall | undefined = undefined;

export async function connect(phoneNumber: string) {
  if (call == undefined) {
    const token = await getWebphoneToken();
    const device = new Twilio.Device(token, { edge: "tokyo" });
    device.on("error", (err: unknown) => {
      console.error(err);
    });
    call = await device.connect({
      params: {
        phone: phoneNumber,
      },
    });
    call.on("error", (err: unknown) => {
      console.error(err);
    });
    call.on("disconnect", () => {
      console.log("call disconnected.");
      call = undefined;
    });
  }
}

export function disconnect(): void {
  if (call) {
    call.disconnect();
    call = undefined;
  }
}
