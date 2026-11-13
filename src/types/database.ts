export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = 'household' | 'corporation';
export type WasteType = 'organic' | 'recyclable';
export type BinStatus = 'normal' | 'warning' | 'full' | 'offline';
export type AlertSeverity = 'low' | 'medium' | 'high';
export type CollectionStatus = 'pending' | 'assigned' | 'collected';
export type FeedbackStatus = 'pending_review' | 'approved' | 'rejected' | 'exported_for_training';
export type CorrectedClass =
  | 'Bouteille_plastique'
  | 'Brique_en_carton'
  | 'Emballage_metallique'
  | 'Ordure_ménagère'
  | 'Papier_Carton'
  | 'Verre'
  | 'organic';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          role: UserRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email: string;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
      };
      bins: {
        Row: {
          id: string;
          bin_code: string;
          bin_name: string;
          waste_type: WasteType;
          location_name: string;
          latitude: number | null;
          longitude: number | null;
          fill_level: number;
          status: BinStatus;
          last_updated: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          bin_code: string;
          bin_name: string;
          waste_type: WasteType;
          location_name: string;
          latitude?: number | null;
          longitude?: number | null;
          fill_level?: number;
          status?: BinStatus;
          last_updated?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          bin_code?: string;
          bin_name?: string;
          waste_type?: WasteType;
          location_name?: string;
          latitude?: number | null;
          longitude?: number | null;
          fill_level?: number;
          status?: BinStatus;
          last_updated?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      sensor_readings: {
        Row: {
          id: string;
          bin_id: string;
          device_id: string | null;
          distance_cm: number;
          fill_percentage: number;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          bin_id: string;
          device_id?: string | null;
          distance_cm: number;
          fill_percentage: number;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          bin_id?: string;
          device_id?: string | null;
          distance_cm?: number;
          fill_percentage?: number;
          recorded_at?: string;
        };
      };
      waste_predictions: {
        Row: {
          id: string;
          user_id: string | null;
          bin_id: string | null;
          predicted_class: 'ORGANIC' | 'RECYCLABLE' | 'UNKNOWN' | string;
          confidence: number;
          selected_bin: string | null;
          action_taken: string;
          image_url: string | null;
          model_version: string | null;
          processing_time_ms: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          bin_id?: string | null;
          predicted_class: 'ORGANIC' | 'RECYCLABLE' | 'UNKNOWN' | string;
          confidence: number;
          selected_bin?: string | null;
          action_taken: string;
          image_url?: string | null;
          model_version?: string | null;
          processing_time_ms?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          bin_id?: string | null;
          predicted_class?: 'ORGANIC' | 'RECYCLABLE' | 'UNKNOWN' | string;
          confidence?: number;
          selected_bin?: string | null;
          action_taken?: string;
          image_url?: string | null;
          model_version?: string | null;
          processing_time_ms?: number | null;
          created_at?: string;
        };
      };
      alerts: {
        Row: {
          id: string;
          bin_id: string | null;
          alert_type: string;
          message: string;
          severity: AlertSeverity;
          is_resolved: boolean;
          created_at: string;
          resolved_at: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          bin_id?: string | null;
          alert_type: string;
          message: string;
          severity?: AlertSeverity;
          is_resolved?: boolean;
          created_at?: string;
          resolved_at?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          bin_id?: string | null;
          alert_type?: string;
          message?: string;
          severity?: AlertSeverity;
          is_resolved?: boolean;
          created_at?: string;
          resolved_at?: string | null;
          updated_at?: string;
        };
      };
      collection_tasks: {
        Row: {
          id: string;
          bin_id: string;
          priority: AlertSeverity;
          status: CollectionStatus;
          assigned_to: string | null;
          created_at: string;
          completed_at: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          bin_id: string;
          priority?: AlertSeverity;
          status?: CollectionStatus;
          assigned_to?: string | null;
          created_at?: string;
          completed_at?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          bin_id?: string;
          priority?: AlertSeverity;
          status?: CollectionStatus;
          assigned_to?: string | null;
          created_at?: string;
          completed_at?: string | null;
          updated_at?: string;
        };
      };
      system_events: {
        Row: {
          id: string;
          event_type: string;
          device_id: string | null;
          message: string;
          metadata: Json;
          success: boolean;
          error_message: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_type: string;
          device_id?: string | null;
          message: string;
          metadata?: Json;
          success?: boolean;
          error_message?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          event_type?: string;
          device_id?: string | null;
          message?: string;
          metadata?: Json;
          success?: boolean;
          error_message?: string | null;
          created_at?: string;
        };
      };
      bin_calibrations: {
        Row: {
          id: string;
          bin_id: string;
          empty_distance_cm: number;
          full_distance_cm: number;
          full_threshold_percentage: number;
          sensor_offline_timeout_seconds: number;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          bin_id: string;
          empty_distance_cm: number;
          full_distance_cm: number;
          full_threshold_percentage?: number;
          sensor_offline_timeout_seconds?: number;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          bin_id?: string;
          empty_distance_cm?: number;
          full_distance_cm?: number;
          full_threshold_percentage?: number;
          sensor_offline_timeout_seconds?: number;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      hardware_commands: {
        Row: {
          id: string;
          command: string;
          bin_id: string | null;
          requested_by: string | null;
          hardware_mode: 'mock' | 'serial';
          status: 'queued' | 'sent' | 'acknowledged' | 'failed' | 'blocked';
          response_message: string | null;
          error_message: string | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          command: string;
          bin_id?: string | null;
          requested_by?: string | null;
          hardware_mode: 'mock' | 'serial';
          status: 'queued' | 'sent' | 'acknowledged' | 'failed' | 'blocked';
          response_message?: string | null;
          error_message?: string | null;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          command?: string;
          bin_id?: string | null;
          requested_by?: string | null;
          hardware_mode?: 'mock' | 'serial';
          status?: 'queued' | 'sent' | 'acknowledged' | 'failed' | 'blocked';
          response_message?: string | null;
          error_message?: string | null;
          created_at?: string;
          completed_at?: string | null;
        };
      };
      model_feedback: {
        Row: {
          id: string;
          prediction_id: string | null;
          submitted_by: string | null;
          image_url: string | null;
          raw_model_class: string | null;
          model_confidence: number | null;
          corrected_class: CorrectedClass;
          feedback_source: string;
          status: FeedbackStatus;
          notes: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          prediction_id?: string | null;
          submitted_by?: string | null;
          image_url?: string | null;
          raw_model_class?: string | null;
          model_confidence?: number | null;
          corrected_class: CorrectedClass;
          feedback_source?: string;
          status?: FeedbackStatus;
          notes?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          prediction_id?: string | null;
          submitted_by?: string | null;
          image_url?: string | null;
          raw_model_class?: string | null;
          model_confidence?: number | null;
          corrected_class?: CorrectedClass;
          feedback_source?: string;
          status?: FeedbackStatus;
          notes?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
  };
}
