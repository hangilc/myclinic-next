"use client";

import { forwardRef, useImperativeHandle, useState } from "react";
import EditableDate from "@/components/EditableDate";
import DatePickerPanel from "@/components/date-picker/DatePicker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";
import { DateWrapper } from "@/lib/date-wrapper";

interface PatientFormValues {
  lastName: string;
  firstName: string;
  lastNameYomi: string;
  firstNameYomi: string;
  sex: string;
  birthday: string;
  address: string;
  phone: string;
}

export interface PatientFormValidationResult {
  value: PatientFormValues;
  errors: string[];
}

export interface PatientFormRef {
  validate: () => PatientFormValidationResult;
  setValues: (values: PatientFormValues) => void;
}

interface PatientFormProps {
  init?: PatientFormValues;
  onChange?: () => void;
}

const PatientForm = forwardRef<PatientFormRef, PatientFormProps>(
  function PatientForm({ init, onChange }, ref) {
    const [lastName, setLastName] = useState(init?.lastName ?? "");
    const [firstName, setFirstName] = useState(init?.firstName ?? "");
    const [lastNameYomi, setLastNameYomi] = useState(init?.lastNameYomi ?? "");
    const [firstNameYomi, setFirstNameYomi] = useState(init?.firstNameYomi ?? "");
    const [sex, setSex] = useState(init?.sex ?? "M");
    const [birthday, setBirthday] = useState<DateWrapper | null>(
      init?.birthday ? DateWrapper.from(init.birthday) : null
    );
    const [address, setAddress] = useState(init?.address ?? "");
    const [phone, setPhone] = useState(init?.phone ?? "");
    const [birthdayPickerOpen, setBirthdayPickerOpen] = useState(false);

    useImperativeHandle(ref, () => ({
      validate(): PatientFormValidationResult {
        const errors: string[] = [];
        if (!lastName.trim()) errors.push("姓が入力されていません。");
        if (!firstName.trim()) errors.push("名が入力されていません。");
        if (!lastNameYomi.trim()) errors.push("姓のよみが入力されていません。");
        if (!firstNameYomi.trim()) errors.push("名のよみが入力されていません。");
        if (!birthday) errors.push("生年月日が入力されていません。");
        if (!address.trim()) errors.push("住所が入力されていません。");
        if (!phone.trim()) errors.push("電話番号が入力されていません。");
        return {
          value: { lastName: lastName.trim(), firstName: firstName.trim(), lastNameYomi: lastNameYomi.trim(), firstNameYomi: firstNameYomi.trim(), sex, birthday: birthday ? birthday.asSqlDate() : "", address, phone },
          errors,
        };
      },
      setValues(values: PatientFormValues) {
        setLastName(values.lastName);
        setFirstName(values.firstName);
        setLastNameYomi(values.lastNameYomi);
        setFirstNameYomi(values.firstNameYomi);
        setSex(values.sex);
        setBirthday(values.birthday ? DateWrapper.from(values.birthday) : null);
        setAddress(values.address);
        setPhone(values.phone);
      },
    }));

    return (
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-[auto_1fr] gap-2 items-center">
          <div className="text-right">姓</div>
          <AppInput size="sm" value={lastName} onChange={(e) => { setLastName(e.target.value); onChange?.(); }} />
          <div className="text-right">名</div>
          <AppInput size="sm" value={firstName} onChange={(e) => { setFirstName(e.target.value); onChange?.(); }} />
          <div className="text-right">姓よみ</div>
          <AppInput size="sm" value={lastNameYomi} onChange={(e) => { setLastNameYomi(e.target.value); onChange?.(); }} />
          <div className="text-right">名よみ</div>
          <AppInput size="sm" value={firstNameYomi} onChange={(e) => { setFirstNameYomi(e.target.value); onChange?.(); }} />
          <div className="text-right">生年月日</div>
          {birthday ? (
            <div className="flex items-center gap-2">
              <EditableDate date={birthday} onChange={(d) => { setBirthday(d); onChange?.(); }} />
              <AppLink className="text-sm" onClick={() => { setBirthday(null); onChange?.(); }}>
                クリア
              </AppLink>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div>（未入力）</div>
              <Popover open={birthdayPickerOpen} onOpenChange={setBirthdayPickerOpen}>
                <PopoverTrigger
                  render={
                    <button
                      type="button"
                      className="text-[#007bff] cursor-pointer select-none hover:underline hover:underline-offset-[3px] text-sm"
                    >
                      設定
                    </button>
                  }
                />
                <PopoverContent align="start" className="w-auto p-2">
                  <DatePickerPanel
                    anchor={DateWrapper.today()}
                    onEnter={(dw) => {
                      setBirthdayPickerOpen(false);
                      setBirthday(dw);
                      onChange?.();
                    }}
                    onCancel={() => setBirthdayPickerOpen(false)}
                  />
                </PopoverContent>
              </Popover>
            </div>
          )}
          <div className="text-right">性別</div>
          <div className="flex items-center gap-4">
            <label>
              <input type="radio" name="sex" value="M" checked={sex === "M"} onChange={() => { setSex("M"); onChange?.(); }} />{" "}
              男
            </label>
            <label>
              <input type="radio" name="sex" value="F" checked={sex === "F"} onChange={() => { setSex("F"); onChange?.(); }} />{" "}
              女
            </label>
          </div>
          <div className="text-right">住所</div>
          <AppInput size="sm" value={address} onChange={(e) => { setAddress(e.target.value); onChange?.(); }} />
          <div className="text-right">電話</div>
          <AppInput size="sm" value={phone} onChange={(e) => { setPhone(e.target.value); onChange?.(); }} />
        </div>
      </div>
    );
  }
);

export default PatientForm;
